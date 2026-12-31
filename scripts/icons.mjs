// Erzeugt die App-Symbole aus public/icons/icon.svg.
// Aufruf: npm run icons
import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const DIR = new URL('../public/icons/', import.meta.url).pathname
const svg = await readFile(`${DIR}icon.svg`, 'utf8')
// Android schneidet maskierbare Symbole selbst zu: volle Fläche, Motiv kleiner in der Mitte
const maskable = svg.replace(' rx="104"', '').replace('<path ', '<path transform="translate(64 64) scale(.75)" ')

const browser = await chromium.launch()
for (const [file, size, source] of [['icon-192', 192, svg], ['icon-512', 512, svg], ['maskierbar-512', 512, maskable]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${source}`)
  await page.screenshot({ path: `${DIR}${file}.png`, omitBackground: true })
  await page.close()
}
await browser.close()
