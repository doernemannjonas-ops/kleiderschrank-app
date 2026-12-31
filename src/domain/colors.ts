/** Farben zur Auswahl. Die Töne dazu stehen als --swatch-… in design/tokens.css. */
export const COLORS = [
  { id: 'black', label: 'Schwarz' },
  { id: 'gray', label: 'Grau' },
  { id: 'white', label: 'Weiß' },
  { id: 'beige', label: 'Beige' },
  { id: 'brown', label: 'Braun' },
  { id: 'red', label: 'Rot' },
  { id: 'orange', label: 'Orange' },
  { id: 'yellow', label: 'Gelb' },
  { id: 'green', label: 'Grün' },
  { id: 'blue', label: 'Blau' },
  { id: 'navy', label: 'Dunkelblau' },
  { id: 'purple', label: 'Lila' },
  { id: 'pink', label: 'Rosa' },
  { id: 'multi', label: 'Bunt' },
] as const

export type ColorId = (typeof COLORS)[number]['id']

export const colorLabel = (id: string) => COLORS.find((c) => c.id === id)?.label ?? ''

/** Ordnet einen Farbton der Auswahl zu. Werte 0 bis 255. */
export function nameColor(r: number, g: number, b: number): ColorId {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const chroma = max - min
  const light = (max + min) / 2
  /** 0 = grau, 1 = kräftig. Anders als chroma auch bei dunklen Stoffen aussagekräftig */
  const saturation = max === 0 ? 0 : chroma / max
  if (light < 34 && chroma < 22) return 'black'
  if (light > 205 && chroma < 34) return 'white'

  const hue =
    chroma === 0 ? 0 : max === r ? (60 * ((g - b) / chroma) + 360) % 360 : max === g ? 60 * ((b - r) / chroma) + 120 : 60 * ((r - g) / chroma) + 240
  const isWarm = hue >= 15 && hue < 70
  if (isWarm && chroma >= 18 && chroma < 85 && light > 120) return 'beige'
  if (chroma < 14 || saturation < 0.16) return light < 45 ? 'black' : 'gray'
  // Gedämpftes Blau wirkt auf Stoff grau, dunkles Blau dunkelblau
  if (hue >= 190 && hue < 265) return light < 70 ? 'navy' : saturation < 0.22 ? 'gray' : 'blue'
  if (hue < 15 || hue >= 345) return light > 165 ? 'pink' : 'red'
  if (hue < 45) return light < 115 || chroma < 95 ? 'brown' : 'orange'
  if (hue < 70) return light < 90 ? 'brown' : 'yellow'
  if (hue < 190) return 'green'
  if (hue < 300) return 'purple'
  return 'pink'
}

/** Ab diesem Anteil bestimmt ein Farbton das ganze Teil. */
const DOMINANT = 0.5

/** Schlägt die Farbe eines freigestellten Teils vor. Erwartet Bildpunkte als RGBA. */
export function suggestColor(pixels: Uint8ClampedArray): ColorId | '' {
  const votes = new Map<ColorId, number>()
  let total = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3]! < 200) continue
    const color = nameColor(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!)
    votes.set(color, (votes.get(color) ?? 0) + 1)
    total++
  }
  if (total === 0) return ''
  // Schatten und Falten gehören zum selben Stoff
  const merged = (['navy', 'black'] as const).reduce((map, dark) => {
    const other = dark === 'navy' ? 'black' : 'gray'
    const [a, b] = [map.get(dark) ?? 0, map.get(other) ?? 0]
    if (a > 0 && b > 0 && a + b > DOMINANT * total) map.set(a >= b ? dark : other, a + b).delete(a >= b ? other : dark)
    return map
  }, votes)
  const [color, count] = [...merged].reduce((best, entry) => (entry[1] > best[1] ? entry : best))
  return count >= DOMINANT * total ? color : 'multi'
}
