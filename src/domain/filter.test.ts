import { describe, expect, it } from 'vitest'
import { nameColor, suggestColor } from './colors'
import { filterGarments, NO_FILTER, type GarmentFilter } from './filter'
import { testGarment } from './testGarment'

const garments = [
  testGarment('Weißes Hemd', 'tops', { color: 'white', brand: 'Größer', seasons: ['summer'], favorite: true }),
  testGarment('Café-Pulli', 'tops', { color: 'brown', seasons: ['winter', 'autumn'] }),
  testGarment('Jeans', 'bottoms', { color: 'blue' }),
]
const names = (filter: Partial<GarmentFilter>) => filterGarments(garments, { ...NO_FILTER, ...filter }).map((g) => g.name)

describe('Suchen und filtern', () => {
  it('findet über Name, Marke, Farbe und Kategorie, ohne auf Umlaute zu achten', () => {
    expect(names({ text: 'weisses' })).toEqual(['Weißes Hemd'])
    expect(names({ text: 'grosser' })).toEqual(['Weißes Hemd'])
    expect(names({ text: 'cafe' })).toEqual(['Café-Pulli'])
    expect(names({ text: 'braun pulli' })).toEqual(['Café-Pulli'])
    expect(names({ text: 'hosen' })).toEqual(['Jeans'])
    expect(names({ text: 'weiß hose' })).toEqual([])
  })

  it('zeigt Teile ohne Jahreszeit das ganze Jahr', () => {
    expect(names({ seasons: ['winter'] })).toEqual(['Café-Pulli', 'Jeans'])
  })

  it('verbindet Farben mit oder, verschiedene Filter mit und', () => {
    expect(names({ colors: ['white', 'blue'] })).toEqual(['Weißes Hemd', 'Jeans'])
    expect(names({ colors: ['white', 'blue'], category: 'tops' })).toEqual(['Weißes Hemd'])
    expect(names({ onlyFavorites: true })).toEqual(['Weißes Hemd'])
  })
})

describe('Farbe vorschlagen', () => {
  it('benennt typische Stofffarben', () => {
    const cases: [string, [number, number, number]][] = [
      ['black', [22, 22, 25]], ['white', [236, 235, 230]], ['gray', [140, 142, 145]], ['beige', [205, 188, 160]],
      ['brown', [98, 66, 44]], ['red', [176, 38, 40]], ['green', [80, 110, 74]], ['green', [58, 84, 66]], ['gray', [118, 124, 136]], ['blue', [82, 120, 170]],
      ['navy', [30, 38, 66]], ['yellow', [230, 200, 60]], ['pink', [226, 168, 184]],
    ]
    for (const [name, rgb] of cases) expect(nameColor(...rgb), name).toBe(name)
  })

  const fill = (...parts: [number, number, number, number][]) => new Uint8ClampedArray(parts.flatMap((p) => Array(50).fill(p).flat()))

  it('beachtet nur, was zum Teil gehört', () => {
    expect(suggestColor(fill([176, 38, 40, 255], [82, 120, 170, 0], [82, 120, 170, 0]))).toBe('red')
    expect(suggestColor(fill([0, 0, 0, 0]))).toBe('')
  })

  it('nennt gemischte Muster bunt, Falten im Stoff aber nicht', () => {
    expect(suggestColor(fill([176, 38, 40, 255], [82, 120, 170, 255], [80, 110, 74, 255]))).toBe('multi')
    expect(suggestColor(fill([30, 38, 66, 255], [30, 38, 66, 255], [18, 18, 20, 255]))).toBe('navy')
  })
})
