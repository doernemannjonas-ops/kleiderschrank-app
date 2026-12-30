import { describe, expect, it } from 'vitest'
import { clampFit, moveFit, scaleFit } from './fit'
import {
  createCatalog, defaultOrder, moveLayer, putOn, resolveLayers, sameLayers, setVariant, takeOff,
} from './outfit'
import type { Category, Garment, Layer } from './types'

const variant = (id: string, tucked = false) => ({ id, label: id, image: `${id}.webp`, anchor: { x: 0.5, y: 0.5 }, tucked })
const garment = (id: string, category: Category, ...more: ReturnType<typeof variant>[]): Garment => ({
  id, name: id, category, productImage: '', variants: [variant('standard'), ...more],
})

const jeans = garment('jeans', 'bottoms')
const chino = garment('chino', 'bottoms')
const boots = garment('boots', 'shoes')
const tee = garment('tee', 'tops', variant('tucked', true))
const jacket = garment('jacket', 'jackets', variant('closed'))
const belt = garment('belt', 'accessories')
const scarf = garment('scarf', 'accessories')
const catalog = createCatalog([jeans, chino, boots, tee, jacket, belt, scarf])

const wear = (...items: Garment[]) => items.reduce<Layer[]>((l, g) => putOn(l, g, catalog), [])
const ids = (layers: Layer[]) => layers.map((l) => l.garmentId)

describe('Outfit zusammenstellen', () => {
  it('stapelt unabhängig von der Klickreihenfolge: Hose, Schuhe, Oberteil, Jacke, Accessoires', () => {
    expect(ids(wear(belt, jacket, tee, boots, jeans))).toEqual(['jeans', 'boots', 'tee', 'jacket', 'belt'])
  })

  it('ersetzt ein Teil derselben Kategorie', () => {
    expect(ids(wear(jeans, tee, chino))).toEqual(['chino', 'tee'])
  })

  it('erlaubt mehrere Accessoires', () => {
    expect(ids(wear(belt, scarf))).toEqual(['belt', 'scarf'])
  })

  it('zieht ein Teil wieder aus', () => {
    expect(ids(takeOff(wear(jeans, tee), 'jeans'))).toEqual(['tee'])
  })

  it('legt „in der Hose“ unter die Hose und „darüber“ wieder darauf', () => {
    const tucked = setVariant(wear(jeans, tee, jacket), 'tee', 'tucked', catalog)
    expect(ids(tucked)).toEqual(['tee', 'jeans', 'jacket'])
    expect(ids(setVariant(tucked, 'tee', 'standard', catalog))).toEqual(['jeans', 'tee', 'jacket'])
  })

  it('behält eine eigene Reihenfolge, wenn nur die Variante wechselt', () => {
    const custom = moveLayer(wear(jeans, tee, jacket), 'jacket', -1)
    expect(ids(custom)).toEqual(['jeans', 'jacket', 'tee'])
    expect(ids(setVariant(custom, 'jacket', 'closed', catalog))).toEqual(['jeans', 'jacket', 'tee'])
  })

  it('verschiebt nicht über den Rand hinaus', () => {
    const layers = wear(jeans, tee)
    expect(moveLayer(layers, 'jeans', -1)).toBe(layers)
    expect(moveLayer(layers, 'tee', 1)).toBe(layers)
    expect(moveLayer(layers, 'fehlt', 1)).toBe(layers)
  })

  it('stellt die Standard-Reihenfolge wieder her', () => {
    const layers = wear(jeans, tee, jacket)
    expect(sameLayers(defaultOrder(moveLayer(layers, 'jeans', 1), catalog), layers)).toBe(true)
  })

  it('übersteht gelöschte Teile und Varianten', () => {
    const resolved = resolveLayers(
      [{ garmentId: 'weg', variantId: 'x' }, { garmentId: 'jacket', variantId: 'weg' }], catalog,
    )
    expect(resolved.map((r) => [r.garment.id, r.variant.id])).toEqual([['jacket', 'standard']])
  })
})

describe('Passform', () => {
  it('begrenzt Verschiebung und Größe', () => {
    expect(clampFit({ x: 9, y: -9, scale: 0 })).toEqual({ x: 0.4, y: -0.4, scale: 0.7 })
    expect(scaleFit({ x: 0, y: 0, scale: 1 }, 5).scale).toBe(1.3)
  })
  it('verschiebt relativ', () => {
    expect(moveFit({ x: 0.1, y: 0, scale: 1 }, 0.1, -0.05)).toEqual({ x: 0.2, y: -0.05, scale: 1 })
  })
})
