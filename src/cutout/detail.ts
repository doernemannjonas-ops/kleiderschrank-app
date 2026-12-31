import { opened } from './grid'
import { personMask, type Segmentation } from './parts'

/** Rechteck im Raster einer Segmentierung */
export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

/** Abschnitte der Körperhöhe, die sich überlappen: Oberkörper, Hüfte, Beine */
const BANDS = [[-0.03, 0.4], [0.3, 0.72], [0.6, 1.03]] as const
const MARGIN = 0.08

/** Ausschnitte für einen zweiten, vergrößerten Durchgang. Leer, wenn niemand zu sehen ist. */
export function closeUps(s: Segmentation): Box[] {
  const { width: w, height: h } = s
  let [left, top, right, bottom] = [w, h, -1, -1]
  personMask(s).forEach((inside, i) => {
    if (!inside) return
    const x = i % w
    const y = (i - x) / w
    left = Math.min(left, x)
    right = Math.max(right, x + 1)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y + 1)
  })
  if (right < 0) return []
  const side = (right - left) * MARGIN
  const height = bottom - top
  return BANDS.map(([from, to]) => ({
    left: Math.max(0, left - side),
    right: Math.min(w, right + side),
    top: Math.max(0, top + height * from),
    bottom: Math.min(h, top + height * to),
  }))
}

const MAPS = ['background', 'face', 'clothes', 'others'] as const

interface Detail {
  box: Box
  result: Segmentation
}

/** Rechnet Pixel des ganzen Bilds auf den Ausschnitt um und liest dort weich ab. */
function reader({ box, result }: Detail) {
  const { width: dw, height: dh } = result
  return (x: number, y: number) => {
    const sx = Math.min(dw - 1.001, Math.max(0, ((x + 0.5 - box.left) / (box.right - box.left)) * dw - 0.5))
    const sy = Math.min(dh - 1.001, Math.max(0, ((y + 0.5 - box.top) / (box.bottom - box.top)) * dh - 0.5))
    const [fx, fy] = [sx % 1, sy % 1]
    const j = Math.floor(sy) * dw + Math.floor(sx)
    return (map: Float32Array) =>
      (map[j]! * (1 - fx) + map[j + 1]! * fx) * (1 - fy) + (map[j + dw]! * (1 - fx) + map[j + dw + 1]! * fx) * fy
  }
}

/**
 * So viel muss die Person in beiden Durchgängen gemeinsam haben (Schnittmenge durch Vereinigung).
 * Gemessen: brauchbare Ausschnitte ab 0,96, löchrige bei 0,90 und darunter.
 */
const AGREEMENT = 0.93

/**
 * Sieht das Modell nur Beine, erkennt es manchmal niemanden. Solche Ausschnitte fallen
 * auf: Sie widersprechen dem Durchgang über das ganze Bild.
 */
function agrees(whole: Segmentation, detail: Detail): boolean {
  const { box, result } = detail
  const read = reader(detail)
  let both = 0
  let either = 0
  for (let y = Math.ceil(box.top); y < box.bottom; y += 2)
    for (let x = Math.ceil(box.left); x < box.right; x += 2) {
      const before = whole.background[y * whole.width + x]! < 0.5
      const now = read(x, y)(result.background) < 0.5
      if (before && now) both++
      if (before || now) either++
    }
  return both > either * AGREEMENT
}

/** So weit darf ein Ausschnitt die Person nach außen vergrößern (halbe Breite, Anteil der Bildbreite) */
const NEW_EDGE = 0.01

/**
 * Setzt die vergrößerten Durchgänge zusammen. An den Rändern gehen sie weich ineinander
 * über, unbrauchbare entfallen. Was fehlt, kommt aus dem Durchgang über das ganze Bild.
 */
export function mergeDetails(whole: Segmentation, details: Detail[]): Segmentation {
  const { width: w, height: h } = whole
  const weights = new Float32Array(w * h)
  const sums = MAPS.map(() => new Float32Array(w * h))
  const first = Math.min(...details.map((d) => d.box.top))
  const last = Math.max(...details.map((d) => d.box.bottom))

  for (const detail of details) {
    if (!agrees(whole, detail)) continue
    const { box, result } = detail
    const read = reader(detail)
    const fade = (box.bottom - box.top) * 0.12
    for (let y = Math.ceil(box.top); y < box.bottom; y++) {
      const above = box.top === first ? 1 : (y - box.top) / fade
      const below = box.bottom === last ? 1 : (box.bottom - y) / fade
      const weight = Math.min(1, above, below)
      for (let x = Math.ceil(box.left); x < box.right; x++) {
        const at = read(x, y)
        const i = y * w + x
        weights[i]! += weight
        MAPS.forEach((name, n) => (sums[n]![i]! += weight * at(result[name])))
      }
    }
  }
  const merged = { ...whole }
  MAPS.forEach((name, n) => {
    merged[name] = whole[name].map((v, i) => {
      const missing = Math.max(0, 1 - weights[i]!)
      return (sums[n]![i]! + missing * v) / (weights[i]! + missing)
    })
  })
  // Die Ausschnitte dürfen Kanten verschieben, aber nichts Breites erfinden, etwa Stoff auf der Wand
  const added = Uint8Array.from(whole.background, (v, i) => (v > 0.5 && merged.background[i]! < 0.5 ? 1 : 0))
  opened(added, w, h, Math.round(w * NEW_EDGE)).forEach((invented, i) => {
    if (invented) MAPS.forEach((name) => (merged[name][i] = whole[name][i]!))
  })
  return merged
}
