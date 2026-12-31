import type { Category } from '../domain/types'
import { boxBlur, components, opened, tidy } from './grid'

/** Wahrscheinlichkeit je Klasse und Pixel, dazu das Foto in derselben Größe (RGBA). */
export interface Segmentation {
  width: number
  height: number
  background: Float32Array
  /** Gesichtshaut */
  face: Float32Array
  clothes: Float32Array
  /** Schuhe, Hüte, Taschen und Ähnliches */
  others: Float32Array
  photo: Uint8ClampedArray
}

/** Lage der Person im Bild, als Anteil der Bildhöhe bzw. -breite. */
export interface BodyBox {
  top: number
  bottom: number
  headX: number
}

const LIKELY = 0.5

export function personMask(s: Segmentation): Uint8Array {
  const { labels, sizes } = components(Uint8Array.from(s.background, (b) => (b < LIKELY ? 1 : 0)), s.width, s.height)
  const largest = sizes.indexOf(Math.max(...sizes.slice(1)))
  return Uint8Array.from(labels, (l) => (l && l === largest ? 1 : 0))
}

export function measureBody(s: Segmentation): BodyBox | null {
  const { width: w, height: h } = s
  const person = personMask(s)
  const minRow = Math.max(2, w * 0.01)
  let top = -1
  let bottom = -1
  for (let y = 0; y < h; y++) {
    let count = 0
    for (let x = 0; x < w; x++) count += person[y * w + x]!
    if (count < minRow) continue
    if (top < 0) top = y
    bottom = y
  }
  if (top < 0 || bottom - top < h * 0.2) return null
  let sum = 0
  let count = 0
  for (let y = top; y < top + (bottom - top) * 0.1; y++)
    for (let x = 0; x < w; x++)
      if (person[y * w + x]) {
        sum += x
        count++
      }
  return { top: top / h, bottom: (bottom + 1) / h, headX: (sum / count + 0.5) / w }
}

type Rgb = [number, number, number]
/** Typische Farbe einer Fläche und ihr Anteil daran */
interface Tone {
  color: Rgb
  share: number
}

const colorAt = (photo: Uint8ClampedArray, i: number): Rgb => [photo[i * 4]!, photo[i * 4 + 1]!, photo[i * 4 + 2]!]
const distance = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Die typischen Farben einer Fläche (k-Means mit festem Start, also immer gleich). */
function palette(photo: Uint8ClampedArray, mask: Uint8Array, k = 6): Tone[] {
  const pixels = Array.from(mask.keys()).filter((i) => mask[i])
  const step = Math.max(1, Math.floor(pixels.length / 1500))
  const colors = pixels.filter((_, i) => i % step === 0).map((i) => colorAt(photo, i))
  colors.sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]))
  let tones: Tone[] = Array.from({ length: k }, (_, i) => ({
    color: colors[Math.floor(((i + 0.5) * colors.length) / k)]!,
    share: 1 / k,
  }))
  for (let round = 0; round < 8; round++) {
    const sums = tones.map(() => [0, 0, 0, 0] as [number, number, number, number])
    for (const c of colors) {
      const distances = tones.map((t) => distance(c, t.color))
      const sum = sums[distances.indexOf(Math.min(...distances))]!
      sum[0] += c[0]
      sum[1] += c[1]
      sum[2] += c[2]
      sum[3]++
    }
    tones = tones.map((t, i) => {
      const [r, g, b, n] = sums[i]!
      return n ? { color: [r / n, g / n, b / n], share: n / colors.length } : { ...t, share: 0 }
    })
  }
  return tones
}

/** Wie gut passt eine Farbe zu einer Fläche? Häufige Töne zählen mehr als Schatten. */
const affinity = (c: Rgb, tones: Tone[]) =>
  tones.reduce((sum, t) => sum + t.share * Math.exp(-(distance(c, t.color) ** 2) / 800), 1e-4)

/** Wie sehr gleicht eine Fläche farblich der anderen? 1 = wie diese selbst. */
function likeness(photo: Uint8ClampedArray, mask: Uint8Array, model: Uint8Array): number {
  const tones = palette(photo, model)
  const average = (area: Uint8Array) => {
    let sum = 0
    let count = 0
    for (let i = 0; i < area.length; i++)
      if (area[i]) {
        sum += affinity(colorAt(photo, i), tones)
        count++
      }
    return sum / count
  }
  return average(mask) / average(model)
}

/**
 * Teilt eine Fläche zwischen zwei Saaten auf. Jedes Pixel gehört zu der Saat, die auf
 * dem Weg die kleinsten Farbsprünge überwinden muss: Die Grenze liegt so am Saum.
 */
function divide(photo: Uint8ClampedArray, area: Uint8Array, wanted: Uint8Array, unwanted: Uint8Array, w: number): Uint8Array {
  const own = palette(photo, wanted)
  const other = palette(photo, unwanted)
  const similar = new Float32Array(area.length)
  for (let i = 0; i < area.length; i++)
    if (area[i]) {
      const c = colorAt(photo, i)
      const a = affinity(c, own)
      similar[i] = a / (a + affinity(c, other))
    }
  const smooth = boxBlur(similar, w, area.length / w, 1)

  // Dijkstra mit Eimern: Kosten sind kleine ganze Zahlen
  const label = new Uint8Array(area.length)
  const cost = new Int32Array(area.length).fill(2 ** 30)
  const buckets: number[][] = [[]]
  const push = (i: number, value: number, owner: number) => {
    if (value >= cost[i]!) return
    cost[i] = value
    label[i] = owner
    ;(buckets[value] ??= []).push(i)
  }
  for (let i = 0; i < area.length; i++) {
    if (wanted[i]) push(i, 0, 1)
    else if (unwanted[i]) push(i, 0, 2)
  }
  for (let value = 0; value < buckets.length; value++) {
    const bucket = buckets[value]
    if (!bucket) continue
    for (let n = 0; n < bucket.length; n++) {
      const i = bucket[n]!
      if (cost[i] !== value) continue
      const owner = label[i]!
      const x = i % w
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= area.length || !area[j]) continue
        const mismatch = owner === 1 ? 1 - smooth[j]! : smooth[j]!
        push(j, value + 1 + Math.round(60 * Math.max(0, mismatch - 0.35)), owner)
      }
    }
  }
  return label.map((l) => (l === 1 ? 1 : 0))
}

/**
 * Schneidet den Hosensaum gerade ab: Unterhalb der Zeile start entfällt an jedem Bein alles,
 * was deutlich schmaler ist als das Bein selbst. Das sind Reste der Socken.
 */
function straightHem(trousers: Uint8Array, w: number, start: number): Uint8Array {
  const out = trousers.slice()
  const runs = (y: number) => {
    const list: { from: number; to: number }[] = []
    for (let x = 0; x < w; x++) {
      if (!out[y * w + x]) continue
      const from = x
      while (x < w && out[y * w + x]) x++
      list.push({ from, to: x })
    }
    return list
  }
  let legs = runs(start).map((leg) => ({ ...leg, width: leg.to - leg.from }))
  for (let y = start + 1; y < out.length / w; y++) {
    const next: typeof legs = []
    for (const run of runs(y)) {
      const leg = legs.find((l) => l.from < run.to && run.from < l.to)
      if (leg && run.to - run.from >= leg.width * 0.7) next.push({ ...run, width: leg.width })
      else out.fill(0, y * w + run.from, y * w + run.to)
    }
    legs = next
  }
  return out
}

/**
 * Am Bund eines eingesteckten Oberteils: Was dort farblich nicht zum Stoff weiter oben passt,
 * ist Gürtel oder Hose und entfällt samt allem, was in derselben Spalte direkt darunter liegt.
 */
function cutAtBelt(photo: Uint8ClampedArray, top: Uint8Array, upper: Uint8Array, w: number, start: number): Uint8Array {
  const tones = palette(photo, upper).filter((t) => t.share > 0.02)
  const h = top.length / w
  const foreign = top.map((v, i) =>
    v && i >= start * w && tones.every((t) => distance(colorAt(photo, i), t.color) > 50) ? 1 : 0)
  const out = top.slice()
  opened(foreign, w, h, 1).forEach((v, i) => {
    if (v) for (let j = i; j < out.length && out[j]; j += w) out[j] = 0
  })
  return out
}

/** Endet die Person deutlich über den Füßen des Basisbilds, sind sie auf dem Foto nicht zu sehen. */
const isCropped = (body: BodyBox, reference?: BodyBox | null) => !!reference && body.bottom < reference.bottom - 0.06

/**
 * Vorschlag, welche Pixel zum Kleidungsstück gehören. Das Foto liegt schon passend zum
 * Basisbild. Dessen Körper (reference) hilft, wenn das Foto die Füße nicht zeigt.
 * tucked: Oberteil steckt in der Hose, endet also schon am Bund.
 */
export function findGarment(s: Segmentation, category: Category, reference?: BodyBox | null, tucked = false): Uint8Array {
  const { width: w, height: h, photo } = s
  const body = measureBody(s)
  const empty = new Uint8Array(w * h)
  if (!body) return empty

  const person = personMask(s)
  const top = body.top * h
  const cropped = isCropped(body, reference)
  // Fehlen auf dem Foto nur die Zehen, wären alle Höhen sonst etwas zu klein gerechnet
  const isShort = reference && body.bottom < reference.bottom - 0.015
  const size = (isShort ? reference.bottom : body.bottom) * h - top
  const center = body.headX * w
  /** Höhe am Körper: 0 = Scheitel, 1 = Sohle */
  const level = (i: number) => (Math.floor(i / w) - top) / size
  const offset = (i: number) => Math.abs((i % w) - center) / size
  const select = (source: ArrayLike<unknown>, test: (i: number) => boolean) =>
    Uint8Array.from(source, (_, i) => (test(i) ? 1 : 0))
  const count = (mask: Uint8Array) => mask.reduce((sum, v) => sum + v, 0)
  const enough = size * size * 0.002

  if (category === 'shoes') return tidy(select(person, (i) => s.others[i]! > LIKELY && level(i) > 0.85), w, h, 0.1)
  if (category === 'accessories') return tidy(select(person, (i) => s.others[i]! > LIKELY && level(i) <= 0.85), w, h, 0.1)

  const clothes = select(person, (i) => s.clothes[i]! > LIKELY && person[i] === 1)
  const upper = select(clothes, (i) => clothes[i] === 1 && level(i) < 0.36)
  // Ab hier abwärts ist es sicher die Hose. Endet das Foto vorher, zählt sein unterer Rand.
  const legs = category === 'jackets' ? 0.75 : tucked ? 0.48 : 0.6
  const end = (body.bottom * h - top) / size
  const lower = select(clothes, (i) => clothes[i] === 1 && level(i) > Math.min(legs, Math.max(0.55, end - 0.08)))
  if (cropped && category === 'bottoms' && count(lower) <= enough) return empty
  let found: Uint8Array = clothes
  if (count(upper) > enough && count(lower) > enough)
    found = category === 'bottoms' ? divide(photo, clothes, lower, upper, w) : divide(photo, clothes, upper, lower, w)

  if (category === 'tops' && tucked && count(upper) > enough) found = cutAtBelt(photo, found, upper, w, Math.round(top + size * 0.4))

  if (category === 'bottoms' && !cropped) {
    // Socken gehören nicht zur Hose. Fraglich ist nur der Bereich um den Knöchel.
    const feet = select(found, (i) => found[i] === 1 && level(i) > 0.955)
    const legsAbove = select(found, (i) => found[i] === 1 && level(i) < 0.88)
    // Haben die Füße die Farbe der Hose, reicht sie bis zum Boden und bleibt ganz.
    if (count(feet) > enough / 8 && count(legsAbove) > enough && likeness(photo, feet, legsAbove) < 0.6)
      found = divide(photo, found, legsAbove, feet, w)
    found = straightHem(found, w, Math.round(top + size * 0.87))
  }

  if (category === 'jackets') {
    // Offene Jacke: Das Shirt in der Brustmitte hat eine andere Farbe als die Ärmel.
    const chest = select(found, (i) => found[i] === 1 && level(i) > 0.2 && level(i) < 0.36 && offset(i) < 0.02)
    const sleeves = select(found, (i) => found[i] === 1 && level(i) > 0.2 && level(i) < 0.45 && offset(i) > 0.1)
    if (count(chest) > enough / 8 && count(sleeves) > enough / 2) {
      const shirt = palette(photo, chest, 1)[0]!.color
      const differs = palette(photo, sleeves, 3).every((t) => t.share < 0.1 || distance(shirt, t.color) > 45)
      if (differs) found = divide(photo, found, sleeves, chest, w)
    }
  }
  return tidy(found, w, h, 0.03)
}

/** Läuft das Kleidungsstück unten aus dem Foto heraus? */
export function isCutOff(s: Segmentation, garment: Uint8Array, reference?: BodyBox | null): boolean {
  const body = measureBody(s)
  if (!body || !isCropped(body, reference)) return false
  const row = Math.round(body.bottom * s.height - s.height * 0.01) * s.width
  return garment.subarray(row, row + s.width).reduce((sum, v) => sum + v, 0) > s.width * 0.03
}
