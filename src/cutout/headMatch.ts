import { CANVAS } from '../domain/types'
import { measureBody, personMask, type Segmentation } from './parts'
import { zoomPlacement, type Placement, type Size } from './placement'

/** Kopf auf einem Bild: Scheitel, Kinn und Mitte, als Anteil der Bildhöhe bzw. -breite. */
export interface HeadBox {
  top: number
  chin: number
  x: number
}

/** Quadratischer Ausschnitt der Leinwand */
export interface Area {
  x: number
  y: number
  size: number
}

/** Findet den Kopf grob, null ohne sichtbares Gesicht. */
export function measureHead(s: Segmentation): HeadBox | null {
  const { width: w, height: h } = s
  const body = measureBody(s)
  if (!body) return null
  const person = personMask(s)
  const rows = Array.from({ length: h }, (_, y) => {
    let count = 0
    for (let x = 0; x < w; x++) if (person[y * w + x] && s.face[y * w + x]! > 0.5) count++
    return count
  })
  const widest = Math.max(...rows)
  if (widest < w * 0.015) return null
  const chin = (rows.findLastIndex((count) => count > widest * 0.35) + 1) / h
  return chin > body.top ? { top: body.top, chin, x: body.headX } : null
}

/** Platziert das Foto so, dass der Kopf ungefähr auf dem Kopf des Basisbilds liegt. */
export function placeHead(photo: Size, head: HeadBox, target: HeadBox): Placement {
  const scale = ((target.chin - target.top) * CANVAS.height) / ((head.chin - head.top) * photo.height)
  return {
    scale,
    x: target.x * CANVAS.width - head.x * photo.width * scale,
    y: target.top * CANVAS.height - head.top * photo.height * scale,
  }
}

/** Bereich um Kopf und Schultern, in dem beide Fotos genau verglichen werden. */
export function headArea(head: HeadBox): Area {
  const height = (head.chin - head.top) * CANVAS.height
  const size = 2.6 * height
  return { size, x: head.x * CANVAS.width - size / 2, y: head.top * CANVAS.height - 0.4 * height }
}

/** Kinnhöhe innerhalb von headArea. Darunter stört die Kleidung den Vergleich. */
const CHIN = 1.4 / 2.6
const SHOULDER_WEIGHT = 0.2

/** Restlicher Versatz in Pixeln und Vergrößerung um die Bildmitte */
export interface Shift {
  dx: number
  dy: number
  scale: number
}

/**
 * Bringt Gesicht und Umriss zur Deckung. Beide Bilder zeigen denselben Bereich, das Foto
 * liegt schon ungefähr richtig. Gesucht wird schrittweise feiner in Lage und Größe.
 */
export function matchHeads(base: Segmentation, photo: Segmentation): Shift {
  const { width: w, height: h } = base
  const [cx, cy] = [w / 2, h / 2]

  const sample = (map: Float32Array, x: number, y: number) => {
    const px = Math.min(w - 1.001, Math.max(0, x))
    const py = Math.min(h - 1.001, Math.max(0, y))
    const [x0, y0] = [Math.floor(px), Math.floor(py)]
    const [fx, fy] = [px - x0, py - y0]
    const i = y0 * w + x0
    return (map[i]! * (1 - fx) + map[i + 1]! * fx) * (1 - fy) + (map[i + w]! * (1 - fx) + map[i + w + 1]! * fx) * fy
  }
  const difference = ({ dx, dy, scale }: Shift) => {
    let sum = 0
    for (let y = 0; y < h; y += 2)
      for (let x = 0; x < w; x += 2) {
        const i = y * w + x
        const sx = cx + (x - cx - dx) / scale
        const sy = cy + (y - cy - dy) / scale
        const weight = y < CHIN * h ? 1 : SHOULDER_WEIGHT
        sum += weight * (Math.abs(base.background[i]! - sample(photo.background, sx, sy)) + Math.abs(base.face[i]! - sample(photo.face, sx, sy)))
      }
    return sum
  }

  let best: Shift = { dx: 0, dy: 0, scale: 1 }
  let lowest = difference(best)
  for (let step = 1; step > 0.02; step /= 2) {
    const move = step * w * 0.04
    const zoom = step * 0.06
    for (let improved = true; improved; ) {
      improved = false
      for (const [dx, dy, ds] of [[move, 0, 0], [-move, 0, 0], [0, move, 0], [0, -move, 0], [0, 0, zoom], [0, 0, -zoom], [0, move, zoom], [0, -move, -zoom], [0, -move, zoom], [0, move, -zoom]] as const) {
        const next = { dx: best.dx + dx, dy: best.dy + dy, scale: best.scale + ds }
        if (next.scale < 0.7 || next.scale > 1.4) continue
        const value = difference(next)
        if (value >= lowest) continue
        ;[best, lowest, improved] = [next, value, true]
      }
    }
  }
  return best
}

/** Überträgt den gefundenen Versatz auf die Lage des Fotos. */
export function applyShift(placement: Placement, { dx, dy, scale }: Shift, area: Area, pixels: number): Placement {
  const unit = area.size / pixels
  const center = area.size / 2
  const p = zoomPlacement(placement, scale, area.x + center, area.y + center)
  return { ...p, x: p.x + dx * unit, y: p.y + dy * unit }
}
