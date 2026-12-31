import { openPhoto, productPicture, toBlob, visibleBounds, context } from '../cutout/picture'
import { NEUTRAL_FIT } from '../domain/fit'
import type { Category, Fit, GarmentDetails, Outfit } from '../domain/types'
import type { Collection } from './collection'
import { Database } from './database'
import type { BaseSetup, StoredPicture } from './store'

/**
 * Fotos aus der Testphase, als die App noch ohne Konto lief und alles nur im Browser lag.
 * Sie lassen sich einmal ins Konto übernehmen. Danach kann diese Datei entfallen.
 */
const NAME = 'kleiderschrank'
const PREFIX = 'kleiderschrank.test.'

interface GarmentRecord {
  id: string
  name: string
  category: Category
  createdAt: string
  variants: (StoredPicture & { id: string; label: string; tucked?: boolean; anchor: { x: number; y: number }; product: Blob; layer?: Blob })[]
}

const read = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}

const NO_DETAILS: Omit<GarmentDetails, 'name' | 'category'> = {
  brand: '', color: '', material: '', size: '', seasons: [], care: '', note: '',
}

/** Damals waren Produktbilder kleiner, der Ausschnitt hat noch die volle Auflösung. */
async function sharperProduct(cutout: Blob, fallback: Blob): Promise<Blob> {
  const canvas = await openPhoto(cutout)
  const bounds = visibleBounds(context(canvas).getImageData(0, 0, canvas.width, canvas.height).data.filter((_, i) => i % 4 === 3), canvas.width)
  return bounds ? toBlob(productPicture(canvas, bounds)) : fallback
}

export const deviceCopy = {
  /** Findet die Fotos dieses Geräts, null wenn es keine gibt. */
  async find(): Promise<Collection | null> {
    const known = await indexedDB.databases?.()
    if (!known?.some((d) => d.name === NAME)) return null
    const database = new Database(NAME, ['base', 'garments'])
    const base = await database.read<StoredPicture & { setup: BaseSetup }>('base', 'basis')
    if (!base) return null
    const records = await database.readAll<GarmentRecord>('garments')
    const fits = read<Record<string, Fit>>('fits', {})
    return {
      base: async () => ({ picture: { photo: base.photo, cutout: base.cutout }, setup: base.setup }),
      garments: records.map(({ id, name, category, createdAt, variants }) => ({
        id,
        load: async () => ({ id, createdAt, details: { ...NO_DETAILS, name, category } }),
        variants: variants.map((v) => ({
          id: v.id,
          load: async () => ({
            garment: { id, name, category },
            variant: { id: v.id, label: v.label, tucked: v.tucked ?? false, anchor: v.anchor },
            fit: fits[`${id}/${v.id}`] ?? NEUTRAL_FIT,
            photo: v.photo,
            cutout: v.cutout,
            product: await sharperProduct(v.cutout, v.product),
            layer: v.layer,
          }),
        })),
      })),
      // Outfits aus gezeichneten Beispielteilen gehören nicht ins Konto
      outfits: read<Outfit[]>('outfits', []).filter((o) => o.layers.some((l) => records.some((g) => g.id === l.garmentId))),
    }
  },

  async remove(): Promise<void> {
    await new Database(NAME, []).drop()
    Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).forEach((key) => localStorage.removeItem(key))
  },
}
