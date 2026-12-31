import { CANVAS } from '../domain/types'
import type { Placement, Size } from './placement'

/** Größte Kantenlänge, mit der gearbeitet wird. Mehr bringt auf der Leinwand nichts. */
const MAX_EDGE = 3000

export function createCanvas(width = CANVAS.width, height = CANVAS.height): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

export const context = (canvas: HTMLCanvasElement) => canvas.getContext('2d', { willReadFrequently: true })!

/**
 * Öffnet ein Foto und zeichnet es neu. Dabei fallen alle Metadaten weg, auch der Standort.
 */
export async function openPhoto(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file)
  const shrink = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = createCanvas(Math.round(bitmap.width * shrink), Math.round(bitmap.height * shrink))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas
}

/** Zeichnet eine verkleinerte Fassung, etwa für die Erkennung. */
export function shrink(source: HTMLCanvasElement, width: number, height: number): HTMLCanvasElement {
  const canvas = createCanvas(width, height)
  const ctx = context(canvas)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, width, height)
  return canvas
}

/** Foto auf der Leinwand. Was das Foto nicht abdeckt, bekommt eine neutrale Farbe. */
export function placePhoto(photo: HTMLCanvasElement, placement: Placement, size: Size = CANVAS): HTMLCanvasElement {
  const canvas = createCanvas(size.width, size.height)
  const ctx = context(canvas)
  ctx.fillStyle = '#d8d8d6'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(photo, placement.x, placement.y, photo.width * placement.scale, photo.height * placement.scale)
  return canvas
}

export async function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Bild konnte nicht gespeichert werden'))), 'image/webp', 0.92),
  )
}

export interface Bounds {
  left: number
  top: number
  right: number
  bottom: number
}

/** Kleinstes Rechteck um alles Sichtbare, null bei leerer Maske. */
export function visibleBounds(alpha: Uint8ClampedArray, width: number): Bounds | null {
  let [left, top, right, bottom] = [width, Infinity, -1, -1]
  for (let i = 0; i < alpha.length; i++) {
    if (alpha[i]! < 128) continue
    const x = i % width
    const y = (i - x) / width
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = y
  }
  return right < 0 ? null : { left, top, right: right + 1, bottom: bottom + 1 }
}

/** Produktbild 4:5, das Teil mittig mit gleichmäßigem Rand. */
export function productPicture(cutout: HTMLCanvasElement, bounds: Bounds): HTMLCanvasElement {
  const canvas = createCanvas(640, 800)
  const width = bounds.right - bounds.left
  const height = bounds.bottom - bounds.top
  const scale = Math.min(canvas.width / width, canvas.height / height) / 1.2
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    cutout,
    bounds.left, bounds.top, width, height,
    (canvas.width - width * scale) / 2, (canvas.height - height * scale) / 2, width * scale, height * scale,
  )
  return canvas
}
