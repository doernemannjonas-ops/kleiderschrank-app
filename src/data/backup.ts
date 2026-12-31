import { strFromU8, strToU8, unzip, zip, type Unzipped } from 'fflate'
import type { Fit, Garment, GarmentDetails, Outfit } from '../domain/types'
import type { Collection } from './collection'
import type { BaseSetup, Wardrobe, WardrobeStore } from './store'

const DATA_FILE = 'kleiderschrank.json'
const VERSION = 1

/** Inhalt von kleiderschrank.json. Bilder stehen als Pfad innerhalb der ZIP-Datei. */
interface Backup {
  version: number
  createdAt: string
  base: { photo: string; cutout: string; setup: BaseSetup } | null
  garments: (GarmentDetails & {
    id: string
    favorite: boolean
    createdAt: string
    product: { photo: string; cutout: string } | null
    labelPhoto: string | null
    variants: {
      id: string
      label: string
      tucked: boolean
      anchor: { x: number; y: number }
      fit: Fit
      photo: string
      cutout: string
      product: string
      layer: string | null
    }[]
  })[]
  outfits: Outfit[]
}

const EXTENSIONS: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }
const typeOf = (path: string) =>
  Object.entries(EXTENSIONS).find(([, extension]) => path.endsWith(`.${extension}`))?.[0] ?? 'image/webp'

/** Lesbarer Ordnername, eindeutig durch den Anfang der Kennung */
const folderOf = ({ name, id }: Garment) =>
  `bilder/${name.toLowerCase().replaceAll('ß', 'ss').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'teil'}-${id.slice(0, 8)}`

/** Packt alle Daten und Bilder in eine ZIP-Datei. */
export async function createBackup(
  store: WardrobeStore,
  { base, baseSetup, garments, outfits }: Pick<Wardrobe, 'base' | 'baseSetup' | 'garments' | 'outfits'>,
  onProgress: (done: number, total: number) => void,
): Promise<Blob> {
  const files: Record<string, Uint8Array> = {}
  const add = async (path: string, blob: Blob) => {
    const full = `${path}.${EXTENSIONS[blob.type] ?? 'webp'}`
    files[full] = new Uint8Array(await blob.arrayBuffer())
    return full
  }

  const backup: Backup = { version: VERSION, createdAt: new Date().toISOString(), base: null, garments: [], outfits }
  const picture = base.isPlaceholder ? null : await store.loadPicture()
  if (picture && baseSetup)
    backup.base = {
      photo: await add('bilder/basisbild/foto', picture.photo),
      cutout: await add('bilder/basisbild/ausschnitt', picture.cutout),
      setup: baseSetup,
    }

  for (const [index, garment] of garments.entries()) {
    onProgress(index, garments.length)
    const folder = folderOf(garment)
    const product = await store.loadProduct(garment.id)
    const label = await store.loadLabel(garment.id)
    const variants: Backup['garments'][number]['variants'] = []
    for (const variant of garment.variants) {
      const stored = await store.loadVariant(garment.id, variant.id)
      variants.push({
        id: variant.id,
        label: variant.label,
        tucked: variant.tucked ?? false,
        anchor: variant.anchor,
        fit: variant.fit,
        photo: await add(`${folder}/${variant.id}-foto`, stored.photo),
        cutout: await add(`${folder}/${variant.id}-ausschnitt`, stored.cutout),
        product: await add(`${folder}/${variant.id}-produktbild`, stored.product),
        layer: stored.layer ? await add(`${folder}/${variant.id}-ebene`, stored.layer) : null,
      })
    }
    const { id, name, category, brand, color, material, size, seasons, care, note, favorite, createdAt } = garment
    backup.garments.push({
      id, name, category, brand, color, material, size, seasons, care, note, favorite, createdAt,
      product: product && {
        photo: await add(`${folder}/produktfoto`, product.photo),
        cutout: await add(`${folder}/produktbild`, product.cutout),
      },
      labelPhoto: label && (await add(`${folder}/etikett`, label)),
      variants,
    })
  }
  onProgress(garments.length, garments.length)

  files[DATA_FILE] = strToU8(JSON.stringify(backup, null, 2))
  // Bilder sind schon komprimiert, erneutes Packen kostet nur Zeit
  const packed = await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) =>
    zip(files, { level: 0 }, (error, data) => (error ? reject(error) : resolve(data as Uint8Array<ArrayBuffer>))),
  )
  return new Blob([packed], { type: 'application/zip' })
}

/** Öffnet ein Backup. Wirft, wenn die Datei keines ist. */
export async function openBackup(file: Blob): Promise<Collection> {
  const data = new Uint8Array(await file.arrayBuffer())
  const files = await new Promise<Unzipped>((resolve, reject) => unzip(data, (error, all) => (error ? reject(error) : resolve(all))))
  const content = files[DATA_FILE]
  if (!content) throw new Error('Keine Backup-Datei')
  const backup = JSON.parse(strFromU8(content)) as Backup
  if (backup.version !== VERSION) throw new Error(`Unbekannte Backup-Version ${backup.version}`)

  const read = (path: string) => {
    const bytes = files[path]
    if (!bytes) throw new Error(`Im Backup fehlt ${path}`)
    return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: typeOf(path) })
  }
  const pair = (paths: { photo: string; cutout: string }) => ({ photo: read(paths.photo), cutout: read(paths.cutout) })
  const { base } = backup

  return {
    base: base && (async () => ({ picture: pair(base), setup: base.setup })),
    outfits: backup.outfits,
    garments: backup.garments.map(({ id, favorite, createdAt, product, labelPhoto, variants, ...details }) => ({
      id,
      load: async () => ({
        id, details, favorite, createdAt,
        product: product ? pair(product) : undefined,
        label: labelPhoto ? read(labelPhoto) : undefined,
      }),
      variants: variants.map(({ fit, photo, cutout, product: productPath, layer, ...variant }) => ({
        id: variant.id,
        load: async () => ({
          garment: { id, name: details.name, category: details.category },
          variant,
          fit,
          ...pair({ photo, cutout }),
          product: read(productPath),
          layer: layer ? read(layer) : undefined,
        }),
      })),
    })),
  }
}
