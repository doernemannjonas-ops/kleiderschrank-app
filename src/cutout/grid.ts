// Kleine Rechenbausteine auf Pixelrastern. Ohne Browser-Funktionen, damit sie testbar bleiben.

/** Mittelwert im Quadrat mit Kantenlänge 2r+1, in linearer Zeit. */
export function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const rows = new Float32Array(src.length)
  for (let y = 0; y < h; y++) {
    const start = y * w
    let sum = 0
    for (let x = 0; x < Math.min(r, w); x++) sum += src[start + x]!
    for (let x = 0; x < w; x++) {
      if (x + r < w) sum += src[start + x + r]!
      if (x > r) sum -= src[start + x - r - 1]!
      rows[start + x] = sum / (Math.min(x + r, w - 1) - Math.max(x - r, 0) + 1)
    }
  }
  // Senkrecht zeilenweise mit laufenden Spaltensummen: schont den Zwischenspeicher
  const out = new Float32Array(src.length)
  const sums = new Float64Array(w)
  const add = (y: number, sign: number) => {
    const start = y * w
    for (let x = 0; x < w; x++) sums[x]! += sign * rows[start + x]!
  }
  for (let y = 0; y < Math.min(r, h); y++) add(y, 1)
  for (let y = 0; y < h; y++) {
    if (y + r < h) add(y + r, 1)
    if (y > r) add(y - r - 1, -1)
    const scale = 1 / (Math.min(y + r, h - 1) - Math.max(y - r, 0) + 1)
    for (let x = 0; x < w; x++) out[y * w + x] = sums[x]! * scale
  }
  return out
}

/** Skaliert ein Raster bilinear auf eine andere Größe. */
export function resample(src: Float32Array, sw: number, sh: number, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const fy = Math.min(sh - 1, Math.max(0, ((y + 0.5) * sh) / h - 0.5))
    const y0 = Math.floor(fy)
    const y1 = Math.min(sh - 1, y0 + 1)
    const ty = fy - y0
    for (let x = 0; x < w; x++) {
      const fx = Math.min(sw - 1, Math.max(0, ((x + 0.5) * sw) / w - 0.5))
      const x0 = Math.floor(fx)
      const x1 = Math.min(sw - 1, x0 + 1)
      const tx = fx - x0
      const top = src[y0 * sw + x0]! * (1 - tx) + src[y0 * sw + x1]! * tx
      const bottom = src[y1 * sw + x0]! * (1 - tx) + src[y1 * sw + x1]! * tx
      out[y * w + x] = top * (1 - ty) + bottom * ty
    }
  }
  return out
}

/** Behält nur Stellen, die breiter als 2r+1 sind. Schmales verschwindet. */
export function opened(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const core = Float32Array.from(boxBlur(Float32Array.from(mask), w, h, r), (v) => (v > 0.999 ? 1 : 0))
  return Uint8Array.from(boxBlur(core, w, h, r), (v, i) => (mask[i] && v > 1e-6 ? 1 : 0))
}

/** Zusammenhängende Flächen: Nummer je Pixel (0 = nicht gesetzt) und Größe je Nummer. */
export function components(mask: Uint8Array, w: number, h: number) {
  const labels = new Int32Array(mask.length)
  const sizes = [0]
  const stack = new Int32Array(mask.length)
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue
    const label = sizes.length
    let top = 0
    let size = 0
    stack[top++] = start
    labels[start] = label
    while (top > 0) {
      const i = stack[--top]!
      size++
      const x = i % w
      const visit = (j: number) => {
        if (mask[j] && !labels[j]) {
          labels[j] = label
          stack[top++] = j
        }
      }
      if (x > 0) visit(i - 1)
      if (x < w - 1) visit(i + 1)
      if (i >= w) visit(i - w)
      if (i < w * (h - 1)) visit(i + w)
    }
    sizes.push(size)
  }
  return { labels, sizes }
}

/**
 * Entfernt kleine Inseln und schließt winzige Löcher, gemessen an der größten Fläche.
 * Größere Löcher sind echt, etwa der Durchblick zwischen Arm und Körper.
 */
export function tidy(mask: Uint8Array, w: number, h: number, minIsland: number, minHole = 0.002): Uint8Array {
  const islands = components(mask, w, h)
  const largest = Math.max(...islands.sizes)
  const kept = Uint8Array.from(islands.labels, (l) => (l && islands.sizes[l]! >= largest * minIsland ? 1 : 0))
  const holes = components(Uint8Array.from(kept, (v) => 1 - v), w, h)
  return kept.map((v, i) => (v || holes.sizes[holes.labels[i]!]! < largest * minHole ? 1 : 0))
}
