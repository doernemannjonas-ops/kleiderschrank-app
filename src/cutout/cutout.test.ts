import { describe, expect, it } from 'vitest'
import { closeUps, mergeDetails } from './detail'
import { extendHem } from './hem'
import { boxBlur, components, resample, tidy } from './grid'
import { applyShift, headArea, matchHeads, measureHead, placeHead } from './headMatch'
import { findGarment, isCutOff, measureBody, type Segmentation } from './parts'
import { alignBody, IDEAL_BODY, isAligned, isNear, zoomPlacement } from './placement'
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
    background: new Float32Array(W * H), face: new Float32Array(W * H), clothes: new Float32Array(W * H), others: new Float32Array(W * H),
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
      s.face[i] = inHead ? 1 : 0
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

  it('trennt Socken von der Hose, lässt lange Hosen aber ganz', () => {
    const socks = findGarment(person((_, y) => (y < 74 ? WHITE : y < 132 ? BLUE : [150, 150, 150])), 'bottoms')
    expect([at(socks, 55, 100), at(socks, 55, 128), at(socks, 55, 137)]).toEqual([1, 1, 0])
    const long = findGarment(person((_, y) => (y < 74 ? WHITE : BLUE)), 'bottoms')
    expect([at(long, 55, 128), at(long, 55, 138)]).toEqual([1, 1])
  })

  it('entfernt schmale Sockenreste am Saum', () => {
    // Am linken Bein läuft ein Streifen in Hosenfarbe bis auf den Fuß
    const mask = findGarment(
      person((x, y) => (y < 74 ? WHITE : y < 130 || (x > 38 && x < 41 && y < 137) ? BLUE : [150, 150, 150])),
      'bottoms',
    )
    expect([at(mask, 40, 126), at(mask, 40, 134), at(mask, 58, 126), at(mask, 58, 134)]).toEqual([1, 0, 1, 0])
  })

  it('setzt vergrößerte Ausschnitte ohne Versatz zusammen', () => {
    const boxes = closeUps(outfit)
    expect(boxes).toHaveLength(3)
    expect(boxes[0]!.top).toBeLessThan(10)
    expect(boxes[2]!.bottom).toBeGreaterThan(140)
    // Jeder Ausschnitt zeigt dieselbe Person und denselben Verlauf, zusammengesetzt muss beides wieder stimmen
    const slope = (x: number, y: number) => (x + 0.5) / W / 2 + (y + 0.5) / H / 2
    const size = 96
    const cut = (sees: (box: (typeof boxes)[number]) => boolean) =>
      boxes.map((box) => {
        const read = (value: (x: number, y: number) => number) =>
          Float32Array.from({ length: size * size }, (_, i) =>
            value(box.left + (((i % size) + 0.5) / size) * (box.right - box.left) - 0.5, box.top + ((Math.floor(i / size) + 0.5) / size) * (box.bottom - box.top) - 0.5),
          )
        const background = read((x, y) => (sees(box) ? (at(outfit.background, Math.round(x), Math.round(y)) ?? 1) : 1))
        const map = read(slope)
        return { box, result: { ...outfit, width: size, height: size, background, face: map, clothes: map, others: map } }
      })
    const merged = mergeDetails(outfit, cut(() => true))
    for (const [x, y] of [[50, 30], [40, 60], [55, 90], [60, 130]] as const) expect(at(merged.clothes, x, y)).toBeCloseTo(slope(x, y), 2)
    expect(at(merged.clothes, 1, 1)).toBe(at(outfit.clothes, 1, 1)) // außerhalb bleibt alles wie vorher

    // Erkennt der Ausschnitt mit den Beinen niemanden, gilt dort weiter das ganze Bild
    const blind = mergeDetails(outfit, cut((box) => box !== boxes[2]))
    expect(at(blind.clothes, 55, 125)).toBe(1)
    expect(at(blind.background, 55, 125)).toBe(0)

    // Hält ein Ausschnitt ein breites Stück Wand für Stoff, zählt das ganze Bild
    const seen = cut(() => true)
    const { box, result } = seen[1]!
    const wall = { x: 24, y: 60, r: 3 }
    result.background.forEach((_, i) => {
      const x = box.left + (((i % size) + 0.5) / size) * (box.right - box.left) - 0.5
      const y = box.top + ((Math.floor(i / size) + 0.5) / size) * (box.bottom - box.top) - 0.5
      if (Math.abs(x - wall.x) <= wall.r && Math.abs(y - wall.y) <= wall.r) result.background[i] = 0
    })
    expect(at(mergeDetails(outfit, seen).background, wall.x, wall.y)).toBe(1)
  })

  it('lässt beim eingesteckten Oberteil den Gürtel weg', () => {
    const BELT: Rgb = [115, 50, 30]
    // Rechts bauscht sich das Oberteil, der Gürtel daneben gehört trotzdem nicht dazu
    const top = findGarment(person((x, y) => (y < 66 ? WHITE : y < 72 && x > 40 ? BELT : BLUE)), 'tops', null, true)
    expect([at(top, 50, 60), at(top, 60, 69), at(top, 45, 69), at(top, 50, 80)]).toEqual([1, 0, 0, 0])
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

describe('Oberkörperfotos', () => {
  const outfit = person((_, y) => (y < 74 ? WHITE : BLUE))
  const reference = measureBody(outfit)!

  /** Foto endet bei dieser Zeile, darunter ist nur noch Hintergrund */
  const cropAt = (row: number) => {
    const s = person((_, y) => (y < 74 ? WHITE : BLUE))
    for (const map of [s.clothes, s.others, s.face]) map.fill(0, row * W)
    s.background.fill(1, row * W)
    return s
  }

  it('trennt Oberteil und Hose auch ohne Füße am Saum', () => {
    for (const row of [92, 100, 115]) {
      const top = findGarment(cropAt(row), 'tops', reference)
      expect([at(top, 50, 40), at(top, 50, 71), at(top, 50, 77), at(top, 55, 88)]).toEqual([1, 1, 0, 0])
      const jacket = findGarment(cropAt(row), 'jackets', reference)
      expect([at(jacket, 50, 71), at(jacket, 55, 88)]).toEqual([1, 0])
    }
  })

  it('meldet Teile, die unten aus dem Foto laufen', () => {
    const cropped = cropAt(100)
    expect(isCutOff(cropped, findGarment(cropped, 'tops', reference), reference)).toBe(false)
    expect(isCutOff(cropped, findGarment(cropped, 'bottoms', reference), reference)).toBe(true)
    expect(isCutOff(outfit, findGarment(outfit, 'bottoms', reference), reference)).toBe(false)
  })

  it('erfindet keine Hose, wenn sie nicht im Bild ist', () => {
    expect(findGarment(cropAt(70), 'bottoms', reference).includes(1)).toBe(false)
  })

  it('findet den Kopf und legt ihn auf den des Basisbilds', () => {
    const head = measureHead(outfit)!
    expect(head.top).toBeCloseTo(10 / H, 2)
    expect(head.chin).toBeCloseTo(30 / H, 2)
    const photo = { width: 1536, height: 2048 }
    const target = { top: 0.05, chin: 0.17, x: 0.5 }
    const p = placeHead(photo, head, target)
    expect(p.y + head.chin * photo.height * p.scale).toBeCloseTo(target.chin * 1800)
    expect(p.x + head.x * photo.width * p.scale).toBeCloseTo(600)
  })

  it('gleicht Versatz und Größe am Kopf genau aus', () => {
    // Ovaler Kopf mit Gesicht und Schultern, einmal richtig und einmal verschoben und vergrößert
    const size = 128
    const portrait = (scale: number, mx: number, my: number, shoulders: number): Segmentation => {
      const map = () => new Float32Array(size * size)
      const s: Segmentation = { width: size, height: size, background: map(), face: map(), clothes: map(), others: map(), photo: new Uint8ClampedArray(size * size * 4) }
      const soft = (v: number) => Math.min(1, Math.max(0, 0.5 - v * 12))
      for (let i = 0; i < size * size; i++) {
        const x = ((i % size) - 64 - mx) / scale
        const y = (Math.floor(i / size) - 64 - my) / scale
        const skull = soft(Math.hypot(x / 19, (y + 19) / 26) - 1)
        const body = soft(Math.max(Math.abs(x) / shoulders, (12 - y) / 4 + 1) - 1)
        s.background[i] = 1 - Math.max(skull, body)
        s.face[i] = soft(Math.hypot(x / 15, (y + 13) / 18) - 1)
      }
      return s
    }
    // Auf dem neuen Foto machen dickere Ärmel die Schultern breiter
    const shift = matchHeads(portrait(1, 0, 0, 40), portrait(1.08, 5, -4, 46))
    expect(shift.scale).toBeCloseTo(1 / 1.08, 2)
    expect(Math.abs(shift.dx + 5 * shift.scale)).toBeLessThan(0.7)
    expect(Math.abs(shift.dy - 4 * shift.scale)).toBeLessThan(0.7)
  })

  it('rechnet den Versatz auf die Leinwand um', () => {
    const area = headArea({ top: 0.05, chin: 0.17, x: 0.5 })
    expect(area.x + area.size / 2).toBeCloseTo(600)
    const p = applyShift({ x: 100, y: 50, scale: 2 }, { dx: 10, dy: -5, scale: 1 }, area, 256)
    expect(p).toEqual({ x: 100 + (10 * area.size) / 256, y: 50 - (5 * area.size) / 256, scale: 2 })
  })

  it('erkennt fast gleiche Platzierungen', () => {
    const photo = { width: 1536, height: 2048 }
    const p = { x: 10, y: -20, scale: 0.9 }
    expect(isNear(photo, p, { x: 20, y: -30, scale: 0.91 })).toBe(true)
    expect(isNear(photo, p, { x: 10, y: -20, scale: 1.1 })).toBe(false)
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

  it('franst bei gemustertem Stoff nicht aus', () => {
    const data = photo()
    for (let i = 0; i < w * h; i++) {
      const [x, y] = [i % w, Math.floor(i / w)]
      // Feines Karo, helle Fäden fast in Wandfarbe
      if (isCloth(x, y) && (x % 4 === 0 || y % 4 === 0)) data.set([200, 195, 186], i * 4)
    }
    const alpha = refineMask(data, w, h, coarse, 80, 80)
    const edges = Array.from({ length: h - 40 }, (_, n) => {
      const row = Array.from(alpha.subarray((n + 20) * w, (n + 21) * w), (v) => (v > 127 ? 1 : 0) as number)
      expect(row.filter((v, x) => x > 0 && v !== row[x - 1])).toHaveLength(1) // genau eine Kante je Zeile
      return row.lastIndexOf(1) + (n + 20) * 0.3
    })
    expect(Math.max(...edges) - Math.min(...edges)).toBeLessThan(4)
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

describe('Saum in der Hose', () => {
  const [w, h] = [200, 300]
  /** Rumpf mit Saum bei Zeile 150, daneben ein Ärmel, unten ein Rest Hosenbund */
  const shirt = () => {
    const data = new Uint8ClampedArray(w * h * 4)
    for (let y = 40; y < 150; y++)
      for (let x = 30; x < 140; x++) {
        const isTorso = x >= 60
        if (isTorso || y < 90) data.set(y >= 149 ? [255, 255, 255, 255] : [60, 70, 80 + (y % 3), 255], (y * w + x) * 4)
      }
    return data
  }
  const image = shirt()
  extendHem(image, w, h)
  const pixel = (x: number, y: number) => [...image.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)]

  it('reicht mit Stoff unter den Bund', () => {
    expect(pixel(100, 160).slice(0, 2)).toEqual([60, 70])
    expect(pixel(100, 160)[3]).toBe(255)
    expect(pixel(100, 149)[0]).toBe(60) // Rest vom Bund ist überdeckt
    expect(pixel(100, 172)[3]).toBe(0)
  })
  it('läuft seitlich schräg zu und lässt den Ärmel in Ruhe', () => {
    expect(pixel(61, 160)[3]).toBe(0)
    expect(pixel(40, 89)[3]).toBe(255)
    expect(pixel(40, 95)[3]).toBe(0)
  })
  it('füllt eine Kerbe im Saum', () => {
    const notched = shirt()
    for (let y = 125; y < 147; y++) for (let x = 80; x < 85; x++) notched[(y * w + x) * 4 + 3] = 0
    extendHem(notched, w, h)
    for (const y of [124, 130, 145, 160]) expect(notched[(y * w + 82) * 4 + 3]).toBe(255)
  })
  it('verträgt ein leeres Bild', () => {
    const empty = new Uint8ClampedArray(w * h * 4)
    extendHem(empty, w, h)
    expect(empty.every((v) => v === 0)).toBe(true)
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
