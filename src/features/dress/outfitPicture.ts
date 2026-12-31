import type { Pictures } from '../../data/pictures'
import { context, createCanvas, openPhoto } from '../../cutout/picture'
import type { ResolvedLayer } from '../../domain/outfit'
import { CANVAS, type ImageRef } from '../../domain/types'

/** Zeichnet ein Outfit als ein Bild, zum Teilen. Entspricht der Anzeige in OutfitFigure. */
export async function drawOutfit(pictures: Pictures, baseImage: ImageRef, layers: ResolvedLayer[]): Promise<Blob> {
  const { width, height } = CANVAS
  const canvas = createCanvas()
  const ctx = context(canvas)
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--color-surface')
  ctx.fillRect(0, 0, width, height)

  const open = async (image: ImageRef) => openPhoto(await (await fetch(await pictures.load(image))).blob())
  ctx.drawImage(await open(baseImage), 0, 0, width, height)
  for (const { variant } of layers) {
    const { fit, anchor } = variant
    const [x, y] = [anchor.x * width, anchor.y * height]
    ctx.setTransform(fit.scale, 0, 0, fit.scale, fit.x * width + x * (1 - fit.scale), fit.y * height + y * (1 - fit.scale))
    ctx.drawImage(await open(variant.image), 0, 0, width, height)
    ctx.resetTransform()
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Bild lässt sich nicht erzeugen'))), 'image/jpeg', 0.92),
  )
}
