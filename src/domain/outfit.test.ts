import { describe, expect, it } from 'vitest'
import { clampFit, moveFit, scaleFit } from './fit'
import {
  createCatalog, cycle, defaultOrder, moveLayer, putOn, resolveLayers, sameLayers, setVariant, shuffle, takeOff,
} from './outfit'
import { testGarment, testVariant } from './testGarment'
import type { Category, Garment, Layer, Variant } from './types'

const variant = testVariant
const garment = (id: string, category: Category, ...more: Variant[]): Garment =>
  testGarment(id, category, { variants: [variant('standard'), ...more] })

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

describe('Teile ohne Bild am Körper', () => {
  const plain = testGarment('plain', 'tops', { variants: [] })
  const all = createCatalog([plain, jeans])

  it('lassen sich nicht anziehen', () => {
    expect(putOn([], plain, all)).toEqual([])
  })

  it('fehlen still, wenn sie noch in einem Outfit stehen', () => {
    expect(resolveLayers([{ garmentId: 'plain', variantId: 'weg' }, { garmentId: 'jeans', variantId: 'standard' }], all)).toHaveLength(1)
  })
})

describe('Oberteil in der Hose', () => {
  const tucked = setVariant(wear(tee), 'tee', 'tucked', catalog)

  it('zeigt ohne Hose den schlichten Saum, mit Hose den verlängerten', () => {
    expect(resolveLayers(tucked, catalog)[0]!.variant.image).toBe('tucked-schlicht.webp')
    const withJeans = resolveLayers(putOn(tucked, jeans, catalog), catalog)
    expect(withJeans.find((l) => l.garment.id === 'tee')!.variant.image).toBe('tucked.webp')
  })
})

describe('Durchwechseln', () => {
  const all = [jeans, chino, tee]

  it('geht reihum und beginnt am Ende von vorn', () => {
    expect(ids(cycle([], 'bottoms', 1, all, catalog))).toEqual(['jeans'])
    expect(ids(cycle(wear(jeans), 'bottoms', 1, all, catalog))).toEqual(['chino'])
    expect(ids(cycle(wear(chino), 'bottoms', 1, all, catalog))).toEqual(['jeans'])
    expect(ids(cycle([], 'bottoms', -1, all, catalog))).toEqual(['chino'])
  })

  it('ändert nichts, wenn es keine Auswahl gibt', () => {
    const layers = wear(tee)
    expect(cycle(layers, 'tops', 1, all, catalog)).toBe(layers)
    expect(cycle(layers, 'shoes', 1, all, catalog)).toBe(layers)
  })
})

describe('Zufall', () => {
  const all = [jeans, chino, boots, tee, jacket, belt]

  it('zieht Hose, Schuhe und Oberteil an und wechselt, was sich wechseln lässt', () => {
    for (let round = 0; round < 20; round++) {
      const next = ids(shuffle(wear(jeans, tee), all, catalog))
      expect(next).toEqual(expect.arrayContaining(['chino', 'boots', 'tee']))
      expect(next).not.toContain('jeans')
    }
  })
})
