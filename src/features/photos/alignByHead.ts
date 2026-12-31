import { applyShift, headArea, matchHeads, measureHead, placeHead, type Area } from '../../cutout/headMatch'
import { placePhoto } from '../../cutout/picture'
import type { Placement } from '../../cutout/placement'
import { segmentPicture } from './segmentPicture'

/** Vergleichsgröße. Entspricht der inneren Auflösung des Modells. */
const PIXELS = 256

/**
 * Richtet ein Foto ohne Füße am Basisbild aus: erst grob nach dem Kopf, dann genau im
 * vergrößerten Ausschnitt. Liefert null, wenn auf einem der Bilder kein Gesicht zu sehen ist.
 */
export async function alignByHead(picture: HTMLCanvasElement, basePhoto: HTMLCanvasElement): Promise<Placement | null> {
  const head = measureHead(await segmentPicture(picture))
  const target = head && measureHead(await segmentPicture(basePhoto))
  if (!head || !target) return null

  const area = headArea(target)
  const closeUp = (photo: HTMLCanvasElement, placement: Placement) =>
    segmentPicture(placePhoto(photo, intoArea(placement, area), { width: PIXELS, height: PIXELS }), { width: PIXELS, height: PIXELS })

  const base = await closeUp(basePhoto, { x: 0, y: 0, scale: 1 })
  let placement = placeHead(picture, head, target)
  for (let round = 0; round < 2; round++) {
    const shift = matchHeads(base, await closeUp(picture, placement))
    placement = applyShift(placement, shift, area, PIXELS)
    if (Math.abs(shift.scale - 1) < 0.03) break
  }
  return placement
}

const intoArea = (p: Placement, area: Area): Placement => {
  const unit = PIXELS / area.size
  return { x: (p.x - area.x) * unit, y: (p.y - area.y) * unit, scale: p.scale * unit }
}
