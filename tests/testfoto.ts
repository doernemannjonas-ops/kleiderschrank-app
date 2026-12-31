import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'

const folder = (name: string) => (name === 'figur' ? '../src/assets/platzhalter' : './platzhalter')
const image = (name: string) =>
  `data:image/webp;base64,${readFileSync(new URL(`${folder(name)}/${name}.webp`, import.meta.url)).toString('base64')}`

/**
 * Baut ein „Foto“ aus den Platzhaltern: Figur vor einer Wand, im 3:4-Format der Handykamera.
 * So braucht der Test keine echten Personenfotos im öffentlichen Repo.
 */
export async function testPhoto(page: Page, layers: string[], shift = { x: 0, y: 0 }) {
  const base64 = await page.evaluate(
    async ({ urls, shift }) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 1536, height: 2048 })
      const ctx = canvas.getContext('2d')!
      const wall = ctx.createLinearGradient(0, 0, 1536, 2048)
      wall.addColorStop(0, '#e9e6df')
      wall.addColorStop(1, '#cfcac0')
      ctx.fillStyle = wall
      ctx.fillRect(0, 0, 1536, 2048)
      for (const url of urls) {
        const img = new Image()
        img.src = url
        await img.decode()
        ctx.drawImage(img, 168 + shift.x, 124 + shift.y, 1200, 1800)
      }
      return canvas.toDataURL('image/jpeg', 0.92).split(',')[1]!
    },
    { urls: layers.map(image), shift },
  )
  return { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') }
}

/** „Foto“ eines Teils ohne Person: flach auf einem Holzboden, nicht ganz mittig. */
export async function productPhoto(page: Page, name: string) {
  const base64 = await page.evaluate(async (url) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1536, height: 2048 })
    const ctx = canvas.getContext('2d')!
    for (let plank = 0; plank < 8; plank++) {
      ctx.fillStyle = plank % 2 ? '#b99a78' : '#ae8e6c'
      ctx.fillRect(plank * 192, 0, 190, 2048)
    }
    const img = new Image()
    img.src = url
    await img.decode()
    ctx.shadowColor = 'rgb(0 0 0 / 0.35)'
    ctx.shadowBlur = 30
    ctx.drawImage(img, 130, 270, 1200, 1500)
    return canvas.toDataURL('image/jpeg', 0.92).split(',')[1]!
  }, image(name))
  return { name: 'teil.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') }
}
