import type { Outfit } from '../domain/types'
import type { BaseSetup, GarmentChange, NewVariant, StoredPicture, Wardrobe, WardrobeStore } from './store'

/** Kleiderschrank aus einer anderen Quelle, etwa einem Backup. Bilder werden erst bei Bedarf gelesen. */
export interface Collection {
  base: (() => Promise<{ picture: StoredPicture; setup: BaseSetup }>) | null
  garments: { id: string; load: () => Promise<GarmentChange>; variants: { id: string; load: () => Promise<NewVariant> }[] }[]
  outfits: Outfit[]
}

/**
 * Fügt hinzu, was im Kleiderschrank noch fehlt. Vorhandenes bleibt unverändert, deshalb lässt
 * sich ein abgebrochener Durchlauf einfach wiederholen. Liefert den neuen Stand.
 */
export async function addMissing(
  store: WardrobeStore,
  collection: Collection,
  onProgress: (done: number, total: number) => void,
): Promise<Wardrobe> {
  let wardrobe = await store.refresh()
  const { garments, outfits, base } = wardrobe
  const steps: (() => Promise<Wardrobe>)[] = []

  if (collection.base && base.isPlaceholder)
    steps.push(async () => {
      const { picture, setup } = await collection.base!()
      return store.saveBase(picture, setup)
    })
  for (const garment of collection.garments) {
    const known = garments.find((g) => g.id === garment.id)
    if (!known) steps.push(async () => store.saveGarment(await garment.load()))
    for (const variant of garment.variants)
      if (!known?.variants.some((v) => v.id === variant.id)) steps.push(async () => store.saveVariant(await variant.load()))
  }
  for (const outfit of collection.outfits)
    if (!outfits.some((o) => o.id === outfit.id)) steps.push(() => store.saveOutfit(outfit))

  for (const [index, step] of steps.entries()) {
    onProgress(index, steps.length)
    wardrobe = await step()
  }
  onProgress(steps.length, steps.length)
  return wardrobe
}
