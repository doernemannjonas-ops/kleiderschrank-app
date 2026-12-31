import { closeUps, mergeDetails } from '../../cutout/detail'
import type { Segmentation } from '../../cutout/parts'
import { context, createCanvas, fitPhoto, shrink } from '../../cutout/picture'
import type { Size } from '../../cutout/placement'

/** Größe, in der erkannt wird. Das Modell arbeitet intern noch gröber. */
const GRID = { width: 400, height: 600 }

/** Lädt die Erkennung erst, wenn das erste Foto kommt. */
export async function segmentPicture(picture: HTMLCanvasElement, grid: Size = GRID): Promise<Segmentation> {
  // Kurz Luft lassen, damit der Hinweis „Wird freigestellt …“ vor der Rechenarbeit erscheint
  await new Promise((resolve) => setTimeout(resolve, 40))
  const { segment } = await import('../../cutout/model')
  return segment(shrink(picture, grid.width, grid.height))
}

/** Kantenlänge der vergrößerten Ausschnitte */
const DETAIL = 384

/**
 * Erkennt genauer: erst das ganze Bild, dann Oberkörper, Hüfte und Beine vergrößert.
 * Dauert länger, trennt dafür schmale Lücken, etwa zwischen Arm und Körper.
 */
export async function segmentPerson(picture: HTMLCanvasElement): Promise<Segmentation> {
  const whole = await segmentPicture(picture)
  const x = picture.width / whole.width
  const y = picture.height / whole.height
  const details = []
  for (const box of closeUps(whole)) {
    const part = createCanvas(DETAIL, DETAIL)
    const ctx = context(part)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(picture, box.left * x, box.top * y, (box.right - box.left) * x, (box.bottom - box.top) * y, 0, 0, DETAIL, DETAIL)
    details.push({ box, result: await segmentPicture(part, { width: DETAIL, height: DETAIL }) })
  }
  return details.length > 0 ? mergeDetails(whole, details) : whole
}

/** Größe der Maske für Produktfotos. Feiner ist unnötig, die Kante wird danach am Foto nachgezogen. */
const OBJECT_EDGE = 600

/** Findet ein Teil auf einem Produktfoto an den angegebenen Stellen. */
export async function findObject(picture: HTMLCanvasElement, points: { x: number; y: number }[]) {
  await new Promise((resolve) => setTimeout(resolve, 40))
  const { segmentObject } = await import('../../cutout/objectModel')
  const small = fitPhoto(picture, { width: OBJECT_EDGE, height: OBJECT_EDGE })
  const { width, height, values } = await segmentObject(small, points)
  return { width, height, coarse: Uint8Array.from(values, (v) => (v > 0.5 ? 1 : 0)) }
}
