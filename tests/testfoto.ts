import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'

const image = (name: string) =>
  `data:image/webp;base64,${readFileSync(new URL(`../src/assets/platzhalter/${name}.webp`, import.meta.url)).toString('base64')}`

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
