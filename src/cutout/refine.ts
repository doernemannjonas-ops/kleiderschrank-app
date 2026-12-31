import { boxBlur, resample } from './grid'

const smoothstep = (low: number, high: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

/** Verkleinert ein RGBA-Bild auf halbe Größe, ein Raster je Farbkanal. */
function halve(photo: Uint8ClampedArray, w: number, h: number): [Float32Array, Float32Array, Float32Array] {
  const hw = w >> 1
  const hh = h >> 1
  return [0, 1, 2].map((channel) => {
    const out = new Float32Array(hw * hh)
    for (let y = 0; y < hh; y++)
      for (let x = 0; x < hw; x++) {
        const i = (y * 2 * w + x * 2) * 4 + channel
        out[y * hw + x] = (photo[i]! + photo[i + 4]! + photo[i + w * 4]! + photo[i + w * 4 + 4]!) / 4
      }
    return out
  }) as [Float32Array, Float32Array, Float32Array]
}

/** Durchschnittsfarbe der Umgebung, nur aus Pixeln der gegebenen Fläche. */
function localColor(channels: Float32Array[], weight: Float32Array, w: number, h: number, r: number) {
  const total = boxBlur(weight, w, h, r)
  return {
    total,
    colors: channels.map((c) => {
      const blurred = boxBlur(c.map((v, i) => v * weight[i]!), w, h, r)
      return blurred.map((v, i) => (total[i]! > 0 ? v / total[i]! : 0))
    }),
  }
}

/**
 * Macht aus der groben Maske eine genaue Deckkraft in voller Auflösung.
 * Am Rand entscheidet, ob ein Pixel eher der Farbe innen oder der Farbe außen gleicht.
 * w und h sind gerade, die grobe Maske darf kleiner sein.
 */
export function refineMask(photo: Uint8ClampedArray, w: number, h: number, coarse: Uint8Array, cw: number, ch: number): Uint8ClampedArray {
  const hw = w >> 1
  const hh = h >> 1
  const cell = hw / cw
  // Übergang der groben Maske glätten, damit keine Treppen bleiben
  const soft = boxBlur(resample(Float32Array.from(coarse), cw, ch, hw, hh), hw, hh, Math.round(cell))
  const band = Math.round(cell * 2.5)
  const spread = boxBlur(soft, hw, hh, band)
  const inside = spread.map((v) => (v > 0.985 ? 1 : 0))
  const outside = spread.map((v) => (v < 0.015 ? 1 : 0))

  const channels = halve(photo, w, h)
  const reach = band * 2 + 4
  const inner = localColor(channels, inside, hw, hh, reach)
  const outer = localColor(channels, outside, hw, hh, reach)

  const alpha = new Uint8ClampedArray(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const half = Math.min(hh - 1, y >> 1) * hw + Math.min(hw - 1, x >> 1)
      const i = y * w + x
      if (inside[half]) alpha[i] = 255
      if (inside[half] || outside[half]) continue
      const guess = smoothstep(0.3, 0.7, soft[half]!)
      let along = 0
      let length = 0
      for (let c = 0; c < 3; c++) {
        const direction = inner.colors[c]![half]! - outer.colors[c]![half]!
        along += (photo[i * 4 + c]! - outer.colors[c]![half]!) * direction
        length += direction * direction
      }
      // Bei ähnlichen Farben zählt die grobe Maske mehr
      const trust = inner.total[half]! > 0 && outer.total[half]! > 0 ? smoothstep(15, 60, Math.sqrt(length)) : 0
      const exact = length > 0 ? smoothstep(0.2, 0.8, along / length) : guess
      // Weit weg von der vermuteten Kante darf die Farbe allein nichts mehr umstoßen
      const limit = smoothstep(0, 0.2, soft[half]!) * exact
      const matched = Math.max(limit, smoothstep(0.85, 1, soft[half]!))
      alpha[i] = 255 * (trust * matched + (1 - trust) * guess)
    }
  return alpha
}

/**
 * Setzt die Deckkraft ein und ersetzt am Rand die Farbe durch die des Stoffs daneben.
 * Sonst bliebe ein heller Saum von der Wand hinter dir. Ändert photo direkt.
 */
export function applyMask(photo: Uint8ClampedArray, w: number, h: number, alpha: Uint8ClampedArray): void {
  const hw = w >> 1
  const hh = h >> 1
  const solid = new Float32Array(hw * hh)
  for (let y = 0; y < hh; y++)
    for (let x = 0; x < hw; x++) {
      const i = y * 2 * w + x * 2
      solid[y * hw + x] = Math.min(alpha[i]!, alpha[i + 1]!, alpha[i + w]!, alpha[i + w + 1]!) > 250 ? 1 : 0
    }
  const near = localColor(halve(photo, w, h), solid, hw, hh, 3)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const half = Math.min(hh - 1, y >> 1) * hw + Math.min(hw - 1, x >> 1)
      const a = alpha[i]!
      if (a > 0 && a <= 250 && near.total[half]! > 0)
        for (let c = 0; c < 3; c++) photo[i * 4 + c] = near.colors[c]![half]!
      photo[i * 4 + 3] = a
    }
}
