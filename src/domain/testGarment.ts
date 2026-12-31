import { NEUTRAL_FIT } from './fit'
import type { Category, Garment, Variant } from './types'

/** Bausteine für Tests */
export const testVariant = (id: string, tucked = false): Variant => ({
  id, label: id, image: `${id}.webp`, plainImage: `${id}-schlicht.webp`, anchor: { x: 0.5, y: 0.5 }, fit: NEUTRAL_FIT, tucked,
})

export const testGarment = (id: string, category: Category, change: Partial<Garment> = {}): Garment => ({
  id, name: id, category, brand: '', color: '', material: '', size: '', seasons: [], care: '', note: '', favorite: false,
  productImage: null, hasProductPhoto: false, labelImage: null, variants: [testVariant('standard')], createdAt: '', ...change,
})
