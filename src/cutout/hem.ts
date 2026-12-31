/** So viel vom gefundenen Saum fällt weg: Dort mischt sich oft schon der Hosenbund hinein. */
const TRIM = 0.007
/** So weit reicht der Stoff danach unter den Bund (Anteil der Bildhöhe) */
const REACH = 0.06
/** Seitlich läuft er schräg zu, damit er nicht neben der Hose hervorschaut. */
const TAPER = 0.4

/** Untere Kante je Spalte (-1 = leer) und die Höhe des Saums in der Mitte des Oberteils */
function measureHem(isCloth: (i: number) => boolean, w: number, h: number) {
  const lowest = new Int32Array(w).fill(-1)
  let sum = 0
  let count = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (isCloth(y * w + x)) {
        lowest[x] = y
        sum += x
        count++
      }
  if (!count) return null
  const middle = Math.round(sum / count)
  const around = Array.from(lowest.slice(Math.max(0, middle - Math.round(w * 0.04)), middle + Math.round(w * 0.04)))
  return { lowest, middle, hem: around.sort((a, b) => a - b)[around.length >> 1]! }
}

/** So weit darf der Saum seitlich tiefer liegen als in der Mitte (Anteil der Bildhöhe) */
const SLOPE = 0.008

/**
 * Steckt ein Oberteil in der Hose, endet es am Bund. Was in der Nähe tiefer hängt, sind Reste von
 * Gürtel oder Hose. Kurze Ärmel enden weit darüber, lange weit darunter und außen, sie bleiben.
 * Ändert alpha direkt.
 */
export function trimHem(alpha: Uint8ClampedArray, w: number, h: number): void {
  const measured = measureHem((i) => alpha[i]! > 127, w, h)
  if (!measured) return
  const { lowest, middle, hem } = measured
  const limit = Math.round(hem + h * SLOPE)
  for (const direction of [-1, 1])
    for (let x = middle; x >= 0 && x < w && lowest[x]! > hem - h * 0.03 && lowest[x]! < hem + h * 0.06; x += direction)
      for (let y = limit; y < h; y++) alpha[y * w + x] = 0
}

/**
 * Verlängert ein Oberteil, das in der Hose steckt, nach unten. Sonst bliebe eine Lücke, sobald
 * eine andere Hose tiefer sitzt. Der Stoff über dem Saum wird dafür nach unten gespiegelt.
 * Ändert image (RGBA) direkt.
 */
export function extendHem(image: Uint8ClampedArray, w: number, h: number): void {
  const measured = measureHem((i) => image[i * 4 + 3]! > 127, w, h)
  if (!measured) return
  const { lowest, middle, hem } = measured
  // Je Spalte zählt der durchgehende Stoff: Unter einer Kerbe kann noch ein loser Rest hängen
  const start = Math.max(0, Math.round(hem - h * 0.12))
  for (let x = 0; x < w; x++) {
    let y = start
    while (y < h && image[(y * w + x) * 4 + 3]! > 127) y++
    if (y > start) lowest[x] = y - 1
  }

  // Vom Rumpf nach außen gehen, bis der Saum endet. Ärmel enden auf anderer Höhe.
  const belongs = (x: number) => x >= 0 && x < w && Math.abs(lowest[x]! - hem) < h * 0.03
  // Schmale Kerben im Saum überspringen, sie werden mit aufgefüllt
  const end = (direction: 1 | -1) => {
    let last = middle
    for (let x = middle; Math.abs(x - last) <= w * 0.04; x += direction) if (belongs(x)) last = x
    return last
  }
  const left = end(-1)
  const right = end(1)

  // Geglätteter Saum, damit keine Streifen entstehen
  const radius = Math.round(w * 0.012)
  const hemAt = (x: number) => {
    let total = 0
    let n = 0
    for (let k = x - radius; k <= x + radius; k++)
      if (k >= left && k <= right && belongs(k)) {
        total += lowest[k]!
        n++
      }
    return Math.round((n ? total / n : hem) - h * TRIM)
  }

  for (let x = left; x <= right; x++) {
    const line = hemAt(x)
    const from = belongs(x) ? line : Math.min(line, lowest[x]! - Math.round(h * TRIM))
    for (let y = from + 1; y < h; y++) image[(y * w + x) * 4 + 3] = 0
    const bottom = Math.min(h - 1, line + Math.min(h * REACH, (Math.min(x - left, right - x) + 1) / TAPER))
    for (let y = from + 1; y <= bottom; y++) {
      const source = ((2 * from - y) * w + x) * 4
      if (source < 0 || image[source + 3]! < 250) continue
      image.copyWithin((y * w + x) * 4, source, source + 4)
    }
  }
}
