import type { Fit } from './types'

export const NEUTRAL_FIT: Fit = { x: 0, y: 0, scale: 1 }
export const SCALE = { min: 0.7, max: 1.3 }
const MAX_SHIFT = 0.4

const between = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function clampFit(fit: Fit): Fit {
  return {
    x: between(fit.x, -MAX_SHIFT, MAX_SHIFT),
    y: between(fit.y, -MAX_SHIFT, MAX_SHIFT),
    scale: between(fit.scale, SCALE.min, SCALE.max),
  }
}

export const moveFit = (fit: Fit, dx: number, dy: number): Fit =>
  clampFit({ ...fit, x: fit.x + dx, y: fit.y + dy })

export const scaleFit = (fit: Fit, factor: number): Fit =>
  clampFit({ ...fit, scale: fit.scale * factor })

export const sameFit = (a: Fit, b: Fit) => a.x === b.x && a.y === b.y && a.scale === b.scale
