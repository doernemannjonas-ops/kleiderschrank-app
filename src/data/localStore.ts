import type { Category, Fit, Garment, Outfit, Variant } from '../domain/types'
import * as database from './database'
import { PLACEHOLDER_BASE, PLACEHOLDER_GARMENTS } from './placeholders'
import type { BaseSetup, Draft, NewVariant, StoredPicture, WardrobeStore } from './store'

const PREFIX = 'kleiderschrank.test.'
const BASE_KEY = 'basis'

type BaseRecord = StoredPicture & { setup: BaseSetup }
type VariantRecord = StoredPicture & Omit<Variant, 'image'> & Pick<NewVariant, 'product' | 'layer'>
interface GarmentRecord {
  id: string
  name: string
  category: Category
  createdAt: string
  variants: VariantRecord[]
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

const write = (key: string, value: unknown) => localStorage.setItem(PREFIX + key, JSON.stringify(value))

/** Adressen für Bilder aus der Datenbank, je Bild nur eine. */
const urls = new Map<string, string>()
function urlFor(key: string, blob: Blob): string {
  const old = urls.get(key)
  if (old) URL.revokeObjectURL(old)
  const url = URL.createObjectURL(blob)
  urls.set(key, url)
  return url
}

const loadBaseRecord = () => database.read<BaseRecord>('base', BASE_KEY)
const loadGarmentRecord = (id: string) => database.read<GarmentRecord>('garments', id)

function toGarment({ id, name, category, variants }: GarmentRecord): Garment {
  const [first, ...more] = variants.map((v) => ({
    id: v.id,
    label: v.label,
    tucked: v.tucked,
    anchor: v.anchor,
    image: urlFor(`${id}/${v.id}`, v.layer ?? v.cutout),
  }))
  return { id, name, category, productImage: urlFor(id, variants[0]!.product), variants: [first!, ...more] }
}

/** Bittet den Browser, die Fotos bei knappem Speicher nicht von selbst zu löschen. */
const keepPictures = () => navigator.storage?.persist?.().catch(() => false)

/**
 * Speicher für den Test: nur in diesem Browser, nichts verlässt das Gerät.
 * Solange kein Basisbild da ist, zeigt die App die gezeichneten Platzhalter.
 */
export const localStore: WardrobeStore = {
  loadBase: async () => {
    const base = await loadBaseRecord()
    return base ? { image: urlFor(BASE_KEY, base.cutout), isPlaceholder: false } : PLACEHOLDER_BASE
  },
  loadGarments: async () => {
    if (!(await loadBaseRecord())) return PLACEHOLDER_GARMENTS
    const records = await database.readAll<GarmentRecord>('garments')
    return records.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)).map(toGarment)
  },
  loadFits: async () => read<Record<string, Fit>>('fits', {}),
  saveFit: async (key, fit) => write('fits', { ...read('fits', {}), [key]: fit }),
  loadOutfits: async () => read<Outfit[]>('outfits', []),
  saveOutfit: async (outfit) => {
    const others = read<Outfit[]>('outfits', []).filter((o) => o.id !== outfit.id)
    write('outfits', [outfit, ...others])
  },
  deleteOutfit: async (id) =>
    write('outfits', read<Outfit[]>('outfits', []).filter((o) => o.id !== id)),
  loadDraft: async () => read<Draft | null>('draft', null),
  saveDraft: async (draft) => write('draft', draft),

  loadPicture: async (garmentId, variantId) => {
    if (!garmentId) return (await loadBaseRecord()) ?? null
    const garment = await loadGarmentRecord(garmentId)
    return garment?.variants.find((v) => v.id === variantId) ?? null
  },
  loadBaseSetup: async () => (await loadBaseRecord())?.setup ?? null,
  saveBase: async ({ photo, cutout }, setup) => {
    await database.write('base', BASE_KEY, { photo, cutout, setup } satisfies BaseRecord)
    await keepPictures()
  },
  saveVariant: async ({ garment, variant, photo, cutout, product, layer }) => {
    const existing = await loadGarmentRecord(garment.id)
    const record: VariantRecord = { ...variant, photo, cutout, product, layer }
    const variants = existing?.variants ?? []
    const isKnown = variants.some((v) => v.id === variant.id)
    const next = isKnown ? variants.map((v) => (v.id === variant.id ? record : v)) : [...variants, record]
    await database.write('garments', garment.id, {
      ...garment,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      variants: next,
    } satisfies GarmentRecord)
  },
  deleteVariant: async (garmentId, variantId) => {
    const garment = await loadGarmentRecord(garmentId)
    if (!garment) return
    const variants = garment.variants.filter((v) => v.id !== variantId)
    await (variants.length > 0
      ? database.write('garments', garmentId, { ...garment, variants })
      : database.remove('garments', garmentId))
  },
  deleteGarment: (garmentId) => database.remove('garments', garmentId),
  deletePictures: () => database.clear(),
}
