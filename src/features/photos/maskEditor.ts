import { extendHem } from '../../cutout/hem'
import { findGarment, isCutOff, measureBody, personMask, type BodyBox } from '../../cutout/parts'
import { context, createCanvas, productPicture, toBlob, visibleBounds } from '../../cutout/picture'
import { applyMask, refineMask } from '../../cutout/refine'
import { CANVAS, type Category } from '../../domain/types'
import { segmentPicture } from './segmentPicture'

export type Subject = 'person' | Category

export interface Stroke {
  tool: 'keep' | 'remove'
  /** Durchmesser in Bildpunkten der Leinwand */
  size: number
  points: { x: number; y: number }[]
}

export interface CutResult {
  photo: Blob
  cutout: Blob
  product: Blob
  /** Bild für die Puppe, falls es vom Ausschnitt abweicht */
  layer?: Blob
  anchor: { x: number; y: number }
  body: BodyBox | null
}

const { width: WIDTH, height: HEIGHT } = CANVAS

/**
 * Hält Foto, Maske und Pinselstriche. Die Maske ist die Deckkraft einer Zeichenfläche
 * in Leinwandgröße. Rückgängig spielt alle Striche bis auf den letzten neu ab.
 */
export class MaskEditor {
  private readonly photo: HTMLCanvasElement
  /** Oberteil, das in der Hose steckt */
  private readonly tucked: boolean
  private readonly start = createCanvas()
  private readonly mask = createCanvas()
  private readonly tint = createCanvas()
  private strokes: Stroke[] = []
  private picture: ImageBitmap | undefined
  body: BodyBox | null = null

  constructor(photo: HTMLCanvasElement, tucked: boolean) {
    this.photo = photo
    this.tucked = tucked
  }

  get canUndo() {
    return this.strokes.length > 0
  }

  /** Übernimmt einen gespeicherten Ausschnitt als Ausgangsmaske. */
  async restore(cutout: HTMLCanvasElement) {
    this.picture ??= await createImageBitmap(this.photo)
    const ctx = this.start.getContext('2d')!
    ctx.clearRect(0, 0, WIDTH, HEIGHT)
    ctx.drawImage(cutout, 0, 0, WIDTH, HEIGHT)
    this.reset()
  }

  /** Erkennt das Motiv automatisch. reference ist die Lage des Körpers auf dem Basisbild. */
  async detect(subject: Subject, reference?: BodyBox | null): Promise<'found' | 'empty' | 'cutOff'> {
    this.picture ??= await createImageBitmap(this.photo)
    const ctx = this.start.getContext('2d')!
    ctx.clearRect(0, 0, WIDTH, HEIGHT)
    try {
      const parts = await segmentPicture(this.photo)
      this.body = measureBody(parts)
      const coarse = subject === 'person' ? personMask(parts) : findGarment(parts, subject, reference, this.tucked)
      if (!coarse.includes(1)) return 'empty'
      const alpha = refineMask(this.pixels().data, WIDTH, HEIGHT, coarse, parts.width, parts.height)
      const image = new ImageData(WIDTH, HEIGHT)
      alpha.forEach((a, i) => (image.data[i * 4 + 3] = a))
      ctx.putImageData(image, 0, 0)
      return subject !== 'person' && isCutOff(parts, coarse, reference) ? 'cutOff' : 'found'
    } finally {
      this.reset()
    }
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
    tint.fillRect(0, 0, WIDTH, HEIGHT)
    tint.globalCompositeOperation = 'destination-out'
    tint.drawImage(this.mask, 0, 0)

    const ctx = view.getContext('2d')!
    ctx.clearRect(0, 0, WIDTH, HEIGHT)
    if (this.picture) ctx.drawImage(this.picture, 0, 0)
    ctx.drawImage(this.tint, 0, 0)
  }

  /** So erscheint das Teil auf der Puppe. */
  drawLayer(view: HTMLCanvasElement) {
    this.drawResult(view)
    if (!this.tucked) return
    const ctx = view.getContext('2d')!
    const image = ctx.getImageData(0, 0, WIDTH, HEIGHT)
    extendHem(image.data, WIDTH, HEIGHT)
    ctx.putImageData(image, 0, 0)
  }

  /** Fertiger Ausschnitt mit bereinigten Kanten */
  private drawResult(view: HTMLCanvasElement): Uint8ClampedArray {
    const image = this.pixels()
    const mask = this.mask.getContext('2d')!.getImageData(0, 0, WIDTH, HEIGHT).data
    const alpha = new Uint8ClampedArray(WIDTH * HEIGHT).map((_, i) => mask[i * 4 + 3]!)
    applyMask(image.data, WIDTH, HEIGHT, alpha)
    view.getContext('2d')!.putImageData(image, 0, 0)
    return alpha
  }

  /** Fertige Bilder zum Speichern, null bei leerer Maske */
  async export(): Promise<CutResult | null> {
    const cutout = createCanvas()
    const bounds = visibleBounds(this.drawResult(cutout), WIDTH)
    if (!bounds) return null
    const layer = this.tucked ? createCanvas() : null
    if (layer) this.drawLayer(layer)
    return {
      photo: await toBlob(this.photo),
      cutout: await toBlob(cutout),
      layer: layer ? await toBlob(layer) : undefined,
      product: await toBlob(productPicture(cutout, bounds)),
      anchor: { x: (bounds.left + bounds.right) / 2 / WIDTH, y: (bounds.top + bounds.bottom) / 2 / HEIGHT },
      body: this.body,
    }
  }

  private pixels = () => context(this.photo).getImageData(0, 0, WIDTH, HEIGHT)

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
