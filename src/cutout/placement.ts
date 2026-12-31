import { CANVAS } from '../domain/types'
import type { BodyBox } from './parts'

/** Lage eines Fotos auf der Leinwand: linke obere Ecke und Vergrößerung. */
export interface Placement {
  x: number
  y: number
  scale: number
}

export interface Size {
  width: number
  height: number
}

/** Wo die Person auf dem Basisbild stehen soll: wenig Luft über Kopf und unter den Füßen. */
export const IDEAL_BODY: BodyBox = { top: 0.05, bottom: 0.96, headX: 0.5 }

/** Foto füllt die Leinwand ganz und liegt mittig. */
export function coverPlacement(photo: Size): Placement {
  const scale = Math.max(CANVAS.width / photo.width, CANVAS.height / photo.height)
  return { scale, x: (CANVAS.width - photo.width * scale) / 2, y: (CANVAS.height - photo.height * scale) / 2 }
}

/** Legt das Foto so, dass Kopf und Füße dort landen, wo target sie haben will. */
export function alignBody(photo: Size, body: BodyBox, target: BodyBox): Placement {
  const scale = ((target.bottom - target.top) * CANVAS.height) / ((body.bottom - body.top) * photo.height)
  return {
    scale,
    x: target.headX * CANVAS.width - body.headX * photo.width * scale,
    y: target.top * CANVAS.height - body.top * photo.height * scale,
  }
}

/** Vergrößert um einen festen Punkt der Leinwand. */
export function zoomPlacement(p: Placement, factor: number, x: number, y: number): Placement {
  return { scale: p.scale * factor, x: x - (x - p.x) * factor, y: y - (y - p.y) * factor }
}

/** Wie weit Kopf und Füße abweichen dürfen, etwa durch Schuhe oder Mütze (Anteil der Leinwand) */
const TOLERANCE = 0.05

/** Steht die Person mit dieser Platzierung ungefähr da, wo sie stehen soll? */
export function isAligned(photo: Size, body: BodyBox, placement: Placement, target: BodyBox): boolean {
  const { x, y, scale } = placement
  const off = [
    (y + body.top * photo.height * scale) / CANVAS.height - target.top,
    (y + body.bottom * photo.height * scale) / CANVAS.height - target.bottom,
    (x + body.headX * photo.width * scale) / CANVAS.width - target.headX,
  ]
  return off.every((value) => Math.abs(value) < TOLERANCE)
}

/** Liegt das Foto mit beiden Platzierungen fast gleich? */
export function isNear(photo: Size, a: Placement, b: Placement): boolean {
  const corners = ({ x, y, scale }: Placement) => [x, y, x + photo.width * scale, y + photo.height * scale]
  const other = corners(b)
  return corners(a).every((value, i) => Math.abs(value - other[i]!) < 0.03 * CANVAS.height)
}
