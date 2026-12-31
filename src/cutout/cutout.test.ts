import { describe, expect, it } from 'vitest'
import { boxBlur, components, resample, tidy } from './grid'
import { findGarment, measureBody, type Segmentation } from './parts'
import { alignBody, IDEAL_BODY, isAligned, zoomPlacement } from './placement'
import { applyMask, refineMask } from './refine'

const W = 100
const H = 150
type Rgb = [number, number, number]
const WALL: Rgb = [225, 220, 210]
const SKIN: Rgb = [205, 160, 130]
const WHITE: Rgb = [240, 240, 238]
const BLUE: Rgb = [50, 65, 105]
const BLACK: Rgb = [35, 35, 38]

/** Strichmensch: Kopf, Rumpf, abgespreizte Arme, Beine. Kleidung über eine Farbfunktion. */
function person(clothing: (x: number, y: number) => Rgb | null, shoes = false): Segmentation {
  const s: Segmentation = {
    width: W, height: H,
    background: new Float32Array(W * H), clothes: new Float32Array(W * H), others: new Float32Array(W * H),
    photo: new Uint8ClampedArray(W * H * 4),
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      const dx = Math.abs(x - 50)
      const inHead = y >= 10 && y < 30 && dx < 7
      const inTorso = y >= 30 && y < 78 && dx < 14
      const inArm = y >= 32 && y < 78 && dx >= 17 && dx < 24
      const inShoulder = y >= 30 && y < 36 && dx < 24
      const inLegs = y >= 78 && y < 140 && dx > 2 && dx < 14
      const inside = inHead || inTorso || inArm || inShoulder || inLegs
      const cloth = inside && !inHead ? clothing(x, y) : null
      const isShoe = shoes && inLegs && y > 134
      s.background[i] = inside ? 0 : 1
      s.clothes[i] = cloth && !isShoe ? 1 : 0
      s.others[i] = isShoe ? 1 : 0
      // leichtes, festes Rauschen wie bei echtem Stoff
      const noise = ((x * 7 + y * 13) % 9) - 4
      ;(inside ? (cloth ?? SKIN) : WALL).forEach((v, c) => (s.photo[i * 4 + c] = v + noise))
      s.photo[i * 4 + 3] = 255
    }
  return s
}

const at = (mask: ArrayLike<number>, x: number, y: number) => mask[y * W + x]

describe('Erkennung der Kleidungsstücke', () => {
  const outfit = person((_, y) => (y < 74 ? WHITE : BLUE), true)

  it('misst Scheitel, Sohle und Körpermitte', () => {
    const body = measureBody(outfit)!
    expect(body.top).toBeCloseTo(10 / H, 2)
    expect(body.bottom).toBeCloseTo(140 / H, 2)
    expect(body.headX).toBeCloseTo(0.505, 2)
  })

  it('trennt Oberteil und Hose am Saum', () => {
    const top = findGarment(outfit, 'tops')
    const bottoms = findGarment(outfit, 'bottoms')
    expect([at(top, 50, 40), at(top, 50, 71), at(top, 50, 77), at(top, 55, 110)]).toEqual([1, 1, 0, 0])
    expect([at(bottoms, 50, 40), at(bottoms, 50, 71), at(bottoms, 50, 77), at(bottoms, 55, 110)]).toEqual([0, 0, 1, 1])
  })

  it('findet Schuhe und lässt Haut weg', () => {
    expect(at(findGarment(outfit, 'shoes'), 55, 137)).toBe(1)
    expect(at(findGarment(outfit, 'shoes'), 55, 110)).toBe(0)
    expect(at(findGarment(outfit, 'tops'), 50, 20)).toBe(0)
  })

  it('findet die Hose auch bei freiem Oberkörper', () => {
    const mask = findGarment(person((_, y) => (y >= 74 ? BLUE : null)), 'bottoms')
    expect([at(mask, 50, 60), at(mask, 55, 90)]).toEqual([0, 1])
  })

  it('nimmt bei offener Jacke das Shirt in der Mitte aus', () => {
    const open = findGarment(person((x, y) => (y >= 78 ? BLUE : Math.abs(x - 50) < 6 ? WHITE : BLACK)), 'jackets')
    expect([at(open, 50, 50), at(open, 40, 50), at(open, 30, 60), at(open, 55, 110)]).toEqual([0, 1, 1, 0])
  })

  it('nimmt eine geschlossene Jacke ganz', () => {
    const closed = findGarment(person((_, y) => (y >= 78 ? BLUE : BLACK)), 'jackets')
    expect([at(closed, 50, 50), at(closed, 30, 60), at(closed, 55, 110)]).toEqual([1, 1, 0])
  })

  it('liefert ohne Person eine leere Maske', () => {
    const empty = person(() => null)
    empty.background.fill(1)
    expect(measureBody(empty)).toBeNull()
    expect(findGarment(empty, 'tops').includes(1)).toBe(false)
  })
})

describe('Kanten', () => {
  // Schräge Kante in voller Auflösung, grobe Maske liegt ein Stück daneben
  const [w, h] = [240, 240]
  const isCloth = (x: number, y: number) => x + y * 0.3 < 150
  const photo = () => {
    const data = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < w * h; i++) {
      const color = isCloth(i % w, Math.floor(i / w)) ? BLACK : WALL
      data.set([...color, 255], i * 4)
    }
    return data
  }
  const coarse = Uint8Array.from({ length: 80 * 80 }, (_, i) => (isCloth((i % 80) * 3 + 4, Math.floor(i / 80) * 3) ? 1 : 0))

  it('legt die Maske genau auf die Farbkante', () => {
    const alpha = refineMask(photo(), w, h, coarse, 80, 80)
    let wrong = 0
    for (let i = 0; i < w * h; i++) wrong += Math.abs(alpha[i]! / 255 - (isCloth(i % w, Math.floor(i / w)) ? 1 : 0))
    expect(wrong / h).toBeLessThan(0.5) // im Schnitt unter einem halben Pixel je Zeile
  })

  it('ersetzt am Rand die Wandfarbe durch die Stofffarbe', () => {
    const data = photo()
    const alpha = Uint8ClampedArray.from({ length: w * h }, (_, i) => {
      const distance = 150 - ((i % w) + Math.floor(i / w) * 0.3)
      return distance > 0 ? 255 : distance > -2 ? 120 : 0
    })
    applyMask(data, w, h, alpha)
    const edge = Array.from(alpha.keys()).filter((i) => alpha[i] === 120)
    expect(Math.max(...edge.map((i) => data[i * 4]!))).toBeLessThan(BLACK[0] + 5)
  })
})

describe('Raster', () => {
  it('mittelt am Rand nur über vorhandene Pixel', () => {
    const flat = boxBlur(new Float32Array(35).fill(3), 7, 5, 2)
    flat.forEach((v) => expect(v).toBeCloseTo(3, 5))
  })
  it('vergrößert ohne Versatz', () => {
    expect([...resample(Float32Array.of(0, 1), 2, 1, 4, 1)]).toEqual([0, 0.25, 0.75, 1])
  })
  it('zählt Flächen und räumt auf', () => {
    const mask = Uint8Array.from('1100011000000001'.split(''), Number)
    expect(components(mask, 4, 4).sizes).toEqual([0, 4, 1])
    expect([...tidy(mask, 4, 4, 0.5)].reduce((a, b) => a + b)).toBe(4)
  })
})

describe('Ausrichten', () => {
  it('stellt Scheitel, Sohle und Mitte auf die Zielwerte', () => {
    const size = { width: 1536, height: 2048 }
    const body = { top: 0.1, bottom: 0.9, headX: 0.4 }
    const p = alignBody(size, body, IDEAL_BODY)
    expect(p.y + body.top * size.height * p.scale).toBeCloseTo(IDEAL_BODY.top * 1800)
    expect(p.y + body.bottom * size.height * p.scale).toBeCloseTo(IDEAL_BODY.bottom * 1800)
    expect(p.x + body.headX * size.width * p.scale).toBeCloseTo(600)
  })
  it('erkennt, ob ein neues Foto vom selben Standort stammt', () => {
    const size = { width: 1536, height: 2048 }
    const body = { top: 0.1, bottom: 0.9, headX: 0.4 }
    const p = alignBody(size, body, IDEAL_BODY)
    expect(isAligned(size, { ...body, bottom: 0.92 }, p, IDEAL_BODY)).toBe(true) // jetzt mit Schuhen
    expect(isAligned(size, { top: 0.25, bottom: 0.85, headX: 0.4 }, p, IDEAL_BODY)).toBe(false) // weiter weg
    expect(isAligned(size, { ...body, headX: 0.55 }, p, IDEAL_BODY)).toBe(false) // zur Seite versetzt
  })
  it('hält beim Zoomen den Punkt unter den Fingern fest', () => {
    const p = zoomPlacement({ x: 100, y: 50, scale: 1 }, 2, 300, 250)
    expect(p).toEqual({ x: -100, y: -150, scale: 2 })
  })
})
