import { extendHem, trimHem } from '../../cutout/hem'
import { dropScraps } from '../../cutout/shape'
import { findGarment, isCutOff, measureBody, personMask, type BodyBox } from '../../cutout/parts'
import { context, createCanvas, placePhoto, PRODUCT, productPicture, productPlacement, toBlob, visibleBounds } from '../../cutout/picture'
import { applyMask, refineMask } from '../../cutout/refine'
import type { StoredPicture } from '../../data/store'
import type { Category } from '../../domain/types'
import { findObject, segmentPerson } from './segmentPicture'

/** product = ein Teil ohne Person, flach hingelegt oder am Bügel */
export type Subject = 'person' | 'product' | Category

export interface Point {
  x: number
  y: number
}

export interface Stroke {
  tool: 'keep' | 'remove'
  /** Durchmesser in Bildpunkten der Leinwand */
  size: number
  points: Point[]
}

export interface CutResult extends StoredPicture {
  product: Blob
  /** Bild für die Puppe, falls es vom Ausschnitt abweicht */
  layer?: Blob
  anchor: { x: number; y: number }
  body: BodyBox | null
}

/** Hier liegt ein Teil auf einem Produktfoto fast immer (Anteile des Fotos). */
const LIKELY: Point[] = [{ x: 0.5, y: 0.35 }, { x: 0.5, y: 0.45 }]

/**
 * Hält Foto, Maske und Pinselstriche. Die Maske ist die Deckkraft einer Zeichenfläche
 * in der Größe des Fotos. Rückgängig spielt alle Striche bis auf den letzten neu ab.
 */
export class MaskEditor {
  private readonly photo: HTMLCanvasElement
  /** Oberteil, das in der Hose steckt */
  private readonly tucked: boolean
  readonly width: number
  readonly height: number
  private readonly start: HTMLCanvasElement
  private readonly mask: HTMLCanvasElement
  private readonly tint: HTMLCanvasElement
  private taps: Point[] = []
  private strokes: Stroke[] = []
  private picture: ImageBitmap | undefined
  body: BodyBox | null = null

  constructor(photo: HTMLCanvasElement, tucked: boolean) {
    this.photo = photo
    this.tucked = tucked
    this.width = photo.width
    this.height = photo.height
    this.start = this.canvas()
    this.mask = this.canvas()
    this.tint = this.canvas()
  }

  private canvas = () => createCanvas(this.width, this.height)

  get canUndo() {
    return this.strokes.length > 0
  }

  /** Übernimmt einen gespeicherten Ausschnitt als Ausgangsmaske. */
  async restore(cutout: HTMLCanvasElement) {
    this.picture ??= await createImageBitmap(this.photo)
    const ctx = this.start.getContext('2d')!
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.drawImage(cutout, 0, 0, this.width, this.height)
    this.reset()
  }

  /**
   * Erkennt das Motiv automatisch. reference ist die Lage des Körpers auf dem Basisbild.
   * tap ist eine angetippte Stelle auf einem Produktfoto, mehrere ergänzen sich.
   */
  async detect(subject: Subject, reference?: BodyBox | null, tap?: Point): Promise<'found' | 'empty' | 'cutOff'> {
    this.picture ??= await createImageBitmap(this.photo)
    const { width, height } = this
    const ctx = this.start.getContext('2d')!
    ctx.clearRect(0, 0, width, height)
    try {
      const found = subject === 'product' ? await this.findObject(tap) : await this.findWorn(subject, reference)
      if (!found.coarse.includes(1)) return 'empty'
      const alpha = refineMask(this.pixels().data, width, height, found.coarse, found.width, found.height)
      if (subject === 'tops' || subject === 'jackets' || subject === 'bottoms') dropScraps(alpha, width, height)
      if (this.tucked) trimHem(alpha, width, height)
      const image = new ImageData(width, height)
      alpha.forEach((a, i) => (image.data[i * 4 + 3] = a))
      ctx.putImageData(image, 0, 0)
      return found.isCutOff ? 'cutOff' : 'found'
    } finally {
      this.reset()
    }
  }

  private async findObject(tap?: Point) {
    this.taps = tap ? [...this.taps, tap] : []
    return { ...(await findObject(this.photo, tap ? this.taps : LIKELY)), isCutOff: false }
  }

  private async findWorn(subject: 'person' | Category, reference?: BodyBox | null) {
    const parts = await segmentPerson(this.photo)
    this.body = measureBody(parts)
    const coarse = subject === 'person' ? personMask(parts) : findGarment(parts, subject, reference, this.tucked)
    return { coarse, width: parts.width, height: parts.height, isCutOff: subject !== 'person' && isCutOff(parts, coarse, reference) }
  }

  begin(stroke: Stroke) {
    this.strokes.push(stroke)
    this.paint(stroke, 0)
  }

  extend(x: number, y: number) {
    const stroke = this.strokes.at(-1)
    if (!stroke) return
    stroke.points.push({ x, y })
    this.paint(stroke, stroke.points.length - 2)
  }

  undo() {
    this.strokes.pop()
    this.copyStart()
    this.strokes.forEach((stroke) => this.paint(stroke, 0))
  }

  /** Foto, Entferntes eingefärbt */
  drawEditing(view: HTMLCanvasElement, color: string) {
    const tint = this.tint.getContext('2d')!
    tint.globalCompositeOperation = 'copy'
    tint.fillStyle = color
    tint.fillRect(0, 0, this.width, this.height)
    tint.globalCompositeOperation = 'destination-out'
    tint.drawImage(this.mask, 0, 0)

    const ctx = view.getContext('2d')!
    ctx.clearRect(0, 0, this.width, this.height)
    if (this.picture) ctx.drawImage(this.picture, 0, 0)
    ctx.drawImage(this.tint, 0, 0)
  }

  /** So erscheint das Teil auf der Puppe. */
  drawLayer(view: HTMLCanvasElement) {
    this.drawResult(view)
    if (!this.tucked) return
    const ctx = view.getContext('2d')!
    const image = ctx.getImageData(0, 0, this.width, this.height)
    extendHem(image.data, this.width, this.height)
    ctx.putImageData(image, 0, 0)
  }

  /** Fertiger Ausschnitt mit bereinigten Kanten */
  private drawResult(view: HTMLCanvasElement): Uint8ClampedArray {
    const image = this.pixels()
    const mask = this.mask.getContext('2d')!.getImageData(0, 0, this.width, this.height).data
    const alpha = new Uint8ClampedArray(this.width * this.height).map((_, i) => mask[i * 4 + 3]!)
    applyMask(image.data, this.width, this.height, alpha)
    view.getContext('2d')!.putImageData(image, 0, 0)
    return alpha
  }

  /** Fertige Bilder zum Speichern, null bei leerer Maske */
  async export(): Promise<CutResult | null> {
    const cutout = this.canvas()
    const bounds = visibleBounds(this.drawResult(cutout), this.width)
    if (!bounds) return null
    const layer = this.tucked ? this.canvas() : null
    if (layer) this.drawLayer(layer)
    return {
      photo: await toBlob(this.photo),
      cutout: await toBlob(cutout),
      layer: layer ? await toBlob(layer) : undefined,
      product: await toBlob(productPicture(cutout, bounds)),
      anchor: { x: (bounds.left + bounds.right) / 2 / this.width, y: (bounds.top + bounds.bottom) / 2 / this.height },
      body: this.body,
    }
  }

  /** Produktfoto und Ausschnitt, beide mittig im Format der Produktbilder, null bei leerer Maske */
  async exportProduct(): Promise<StoredPicture | null> {
    const cutout = this.canvas()
    const bounds = visibleBounds(this.drawResult(cutout), this.width)
    if (!bounds) return null
    return {
      photo: await toBlob(placePhoto(this.photo, productPlacement(bounds), PRODUCT)),
      cutout: await toBlob(productPicture(cutout, bounds)),
    }
  }

  private pixels = () => context(this.photo).getImageData(0, 0, this.width, this.height)

  private reset() {
    this.strokes = []
    this.copyStart()
  }

  private copyStart() {
    const ctx = this.mask.getContext('2d')!
    ctx.globalCompositeOperation = 'copy'
    ctx.drawImage(this.start, 0, 0)
  }

  private paint({ tool, size, points }: Stroke, from: number) {
    const ctx = this.mask.getContext('2d')!
    ctx.globalCompositeOperation = tool === 'keep' ? 'source-over' : 'destination-out'
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.lineWidth = size
    ctx.beginPath()
    points.slice(from).forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
    if (points.length - from === 1) ctx.lineTo(points[from]!.x, points[from]!.y) // einzelner Tupfer
    ctx.stroke()
  }
}
