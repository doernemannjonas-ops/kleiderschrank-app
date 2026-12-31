import type { Segmentation } from '../../cutout/parts'
import { shrink } from '../../cutout/picture'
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
