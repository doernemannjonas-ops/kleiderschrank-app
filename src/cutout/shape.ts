import { boxBlur, components, resample } from './grid'

/** Halbe Breite von Streifen, die noch als Rest gelten (Anteil der Bildbreite). Träger sind breiter. */
const STRIP = 0.0035
/** Kleinere Stücke als dieser Anteil am größten gehören nicht zum Teil. */
const ISLAND = 0.08

/**
 * Entfernt, was an einem getragenen Kleidungsstück nicht hängen kann: schmale Fetzen am Saum
 * und lose Stücke Hintergrund daneben. w und h sind gerade. Ändert alpha direkt.
 */
export function dropScraps(alpha: Uint8ClampedArray, w: number, h: number): void {
  const [hw, hh] = [w >> 1, h >> 1]
  const solid = new Float32Array(hw * hh)
  for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) solid[y * hw + x] = alpha[(y * w + x) * 2]! > 127 ? 1 : 0

  // Schrumpfen lässt schmale Stellen verschwinden, Wachsen stellt den Rest wieder her
  const r = Math.max(1, Math.round(w * STRIP))
  const core = Uint8Array.from(boxBlur(solid, hw, hh, r), (v) => (v > 0.999 ? 1 : 0))
  const { labels, sizes } = components(core, hw, hh)
  const largest = Math.max(...sizes)
  const kept = Float32Array.from(labels, (l) => (l && sizes[l]! >= largest * ISLAND ? 1 : 0))
  const grown = Float32Array.from(boxBlur(kept, hw, hh, r + 2), (v) => (v > 0 ? 1 : 0))
  resample(boxBlur(grown, hw, hh, 1), hw, hh, w, h).forEach((v, i) => (alpha[i]! *= v))
}
