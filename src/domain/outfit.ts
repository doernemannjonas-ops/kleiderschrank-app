import { CATEGORIES, type Category, type Garment, type Layer, type Variant } from './types'

export type Catalog = ReadonlyMap<string, Garment>

export interface ResolvedLayer {
  garment: Garment
  variant: Variant
}

/** Von diesen Kategorien trägt man mehrere Teile gleichzeitig. */
const STACKABLE: Category[] = ['accessories']

export const createCatalog = (garments: Garment[]): Catalog => new Map(garments.map((g) => [g.id, g]))

export const variantOf = (garment: Garment, variantId: string): Variant | undefined =>
  garment.variants.find((v) => v.id === variantId) ?? garment.variants[0]

export const isWearable = (garment: Garment) => garment.variants.length > 0

/** Sucht Teile und Varianten zu den Ebenen. Gelöschte Teile fallen still weg. */
export function resolveLayers(layers: Layer[], catalog: Catalog): ResolvedLayer[] {
  const hasBottoms = layers.some((l) => catalog.get(l.garmentId)?.category === 'bottoms')
  return layers.flatMap((layer) => {
    const garment = catalog.get(layer.garmentId)
    const variant = garment && variantOf(garment, layer.variantId)
    if (!variant) return []
    return [{ garment, variant: variant.tucked && !hasBottoms ? { ...variant, image: variant.plainImage } : variant }]
  })
}

function rank(layer: Layer, catalog: Catalog): number {
  const garment = catalog.get(layer.garmentId)
  if (!garment) return CATEGORIES.length
  if (variantOf(garment, layer.variantId)?.tucked) return -1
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
  const standard = garment.variants[0]
  if (!standard) return layers
  const rest = layers.filter((l) => {
    if (l.garmentId === garment.id) return false
    const category = catalog.get(l.garmentId)?.category
    return category !== garment.category || STACKABLE.includes(garment.category)
  })
  return insert(rest, { garmentId: garment.id, variantId: standard.id }, catalog)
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

/** Nächstes oder vorheriges Teil derselben Kategorie, am Ende geht es von vorn los. */
export function cycle(layers: Layer[], category: Category, step: 1 | -1, garments: Garment[], catalog: Catalog): Layer[] {
  const items = garments.filter((g) => g.category === category && isWearable(g))
  const current = items.findIndex((g) => layers.some((l) => l.garmentId === g.id))
  const start = current === -1 && step === -1 ? 0 : current
  const next = items[(start + step + items.length) % items.length]
  return next && next !== items[current] ? putOn(layers, next, catalog) : layers
}

/** Von diesen Kategorien gehört immer ein Teil dazu, die übrigen kommen nur manchmal vor. */
const ALWAYS: Category[] = ['bottoms', 'tops', 'shoes']

/** Würfelt eine Kombination. Bevorzugt Teile, die gerade nicht getragen werden. */
export function shuffle(layers: Layer[], garments: Garment[], catalog: Catalog, random: () => number = Math.random): Layer[] {
  const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)]
  return CATEGORIES.reduce<Layer[]>((outfit, { id }) => {
    if (!ALWAYS.includes(id) && random() < 0.5) return outfit
    const items = garments.filter((g) => g.category === id && isWearable(g))
    const fresh = items.filter((g) => !layers.some((l) => l.garmentId === g.id))
    const garment = pick(fresh.length > 0 ? fresh : items)
    if (!garment) return outfit
    const variant = pick(garment.variants)!
    return setVariant(putOn(outfit, garment, catalog), garment.id, variant.id, catalog)
  }, [])
}
