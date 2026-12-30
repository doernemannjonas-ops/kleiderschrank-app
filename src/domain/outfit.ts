import { CATEGORIES, type Category, type Garment, type Layer, type Variant } from './types'

export type Catalog = ReadonlyMap<string, Garment>

export interface ResolvedLayer {
  garment: Garment
  variant: Variant
}

/** Von diesen Kategorien trägt man mehrere Teile gleichzeitig. */
const STACKABLE: Category[] = ['accessories']

export const createCatalog = (garments: Garment[]): Catalog => new Map(garments.map((g) => [g.id, g]))

export const variantOf = (garment: Garment, variantId: string): Variant =>
  garment.variants.find((v) => v.id === variantId) ?? garment.variants[0]

/** Sucht Teile und Varianten zu den Ebenen. Gelöschte Teile fallen still weg. */
export function resolveLayers(layers: Layer[], catalog: Catalog): ResolvedLayer[] {
  return layers.flatMap((layer) => {
    const garment = catalog.get(layer.garmentId)
    return garment ? [{ garment, variant: variantOf(garment, layer.variantId) }] : []
  })
}

function rank(layer: Layer, catalog: Catalog): number {
  const garment = catalog.get(layer.garmentId)
  if (!garment) return CATEGORIES.length
  if (variantOf(garment, layer.variantId).tucked) return -1
  return CATEGORIES.findIndex((c) => c.id === garment.category)
}

/** Legt die Ebene an ihren Standardplatz, ohne die übrigen umzusortieren. */
function insert(layers: Layer[], layer: Layer, catalog: Catalog): Layer[] {
  const own = rank(layer, catalog)
  const index = layers.findIndex((other) => rank(other, catalog) > own)
  return index === -1 ? [...layers, layer] : layers.toSpliced(index, 0, layer)
}

export const takeOff = (layers: Layer[], garmentId: string): Layer[] =>
  layers.filter((l) => l.garmentId !== garmentId)

/** Zieht ein Teil an. Ein anderes Teil derselben Kategorie wird ersetzt. */
export function putOn(layers: Layer[], garment: Garment, catalog: Catalog): Layer[] {
  const rest = layers.filter((l) => {
    if (l.garmentId === garment.id) return false
    const category = catalog.get(l.garmentId)?.category
    return category !== garment.category || STACKABLE.includes(garment.category)
  })
  return insert(rest, { garmentId: garment.id, variantId: garment.variants[0].id }, catalog)
}

export function setVariant(layers: Layer[], garmentId: string, variantId: string, catalog: Catalog): Layer[] {
  const current = layers.find((l) => l.garmentId === garmentId)
  if (!current) return layers
  const next = { garmentId, variantId }
  // Nur beim Wechsel „darüber“ / „in der Hose“ ändert sich der Platz im Stapel.
  if (rank(current, catalog) === rank(next, catalog)) return layers.map((l) => (l === current ? next : l))
  return insert(takeOff(layers, garmentId), next, catalog)
}

/** Verschiebt eine Ebene um eine Stelle: +1 weiter nach oben, -1 weiter nach unten. */
export function moveLayer(layers: Layer[], garmentId: string, step: 1 | -1): Layer[] {
  const from = layers.findIndex((l) => l.garmentId === garmentId)
  const to = from + step
  const layer = layers[from]
  if (!layer || to < 0 || to >= layers.length) return layers
  return layers.toSpliced(from, 1).toSpliced(to, 0, layer)
}

export const defaultOrder = (layers: Layer[], catalog: Catalog): Layer[] =>
  layers.toSorted((a, b) => rank(a, catalog) - rank(b, catalog))

export const sameLayers = (a: Layer[], b: Layer[]) =>
  a.length === b.length &&
  a.every((l, i) => l.garmentId === b[i]?.garmentId && l.variantId === b[i]?.variantId)
