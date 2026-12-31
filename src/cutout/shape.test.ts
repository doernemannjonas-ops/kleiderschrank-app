import { describe, expect, it } from 'vitest'
import { trimHem } from './hem'
import { dropScraps } from './shape'

const [W, H] = [600, 900]
type Box = [left: number, top: number, right: number, bottom: number]
const draw = (...boxes: Box[]) => {
  const alpha = new Uint8ClampedArray(W * H)
  for (const [left, top, right, bottom] of boxes)
    for (let y = top; y < bottom; y++) alpha.fill(255, y * W + left, y * W + right)
  return alpha
}
const at = (alpha: Uint8ClampedArray, x: number, y: number) => alpha[y * W + x]!

describe('dropScraps', () => {
  const shirt: Box = [200, 200, 400, 500]

  it('entfernt Fetzen am Saum und lose Stücke daneben', () => {
    const alpha = draw(shirt, [390, 500, 394, 580], [450, 300, 480, 330])
    dropScraps(alpha, W, H)
    expect(at(alpha, 392, 540)).toBe(0)
    expect(at(alpha, 465, 315)).toBe(0)
  })

  it('lässt Träger, Ärmel und Ecken stehen', () => {
    const alpha = draw(shirt, [230, 120, 246, 200], [100, 220, 200, 280])
    dropScraps(alpha, W, H)
    for (const [x, y] of [[238, 150], [120, 250], [202, 497], [397, 202]] as const) expect(at(alpha, x, y), `${x}/${y}`).toBe(255)
  })
})

describe('trimHem', () => {
  it('kürzt Reste unter dem Bund, aber keine langen Ärmel', () => {
    const alpha = draw([200, 200, 400, 500], [360, 500, 400, 530], [120, 220, 180, 600])
    trimHem(alpha, W, H)
    expect(at(alpha, 380, 520)).toBe(0)
    expect(at(alpha, 300, 495)).toBe(255)
    expect(at(alpha, 150, 590)).toBe(255)
  })
})
