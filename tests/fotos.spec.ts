import { expect, test, type Locator, type Page } from '@playwright/test'
import { testPhoto } from './testfoto'

// Ein Beispielbild von Google für die automatische Erkennung. Wird nur im Test geladen, nie gespeichert.
const SAMPLE = 'https://storage.googleapis.com/mediapipe-assets/male_full_height_hands.jpg'

let problems: string[] = []
test.beforeEach(async ({ page }) => {
  problems = []
  // MediaPipe meldet Startinformationen als Fehlerausgabe, das ist keine Störung
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('XNNPACK') && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('request', (r) => !/^(http:\/\/localhost:4173|data:|blob:)/.test(r.url()) && problems.push(`Fremder Abruf: ${r.url()}`))
  await page.goto('./#/fotos')
})
test.afterEach(() => expect(problems).toEqual([]))

interface Photo {
  name: string
  mimeType: string
  buffer: Buffer
}
const link = (page: Page, name: string) => page.getByRole('link', { name })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const ready = (page: Page) => expect(button(page, 'Speichern')).toBeEnabled({ timeout: 15000 })

async function choosePhoto(page: Page, photo: Photo) {
  await page.locator('input[type=file]').setInputFiles(photo)
  await expect(page.getByRole('heading', { name: 'Foto ausrichten' })).toBeVisible({ timeout: 15000 })
}

/** Malt einen Strich, Punkte als Anteil der Leinwand */
async function paint(page: Page, points: [number, number][]) {
  const box = (await page.getByRole('img', { name: 'Foto mit Maske' }).boundingBox())!
  const [first, ...rest] = points.map(([x, y]) => [box.x + x * box.width, box.y + y * box.height] as const)
  await page.mouse.move(...first!)
  await page.mouse.down()
  for (const point of rest) await page.mouse.move(...point, { steps: 4 })
  await page.mouse.up()
}

/** Deckkraft eines gezeigten Bildes an einer Stelle (Anteil der Leinwand) */
const opacityAt = (image: Locator, x: number, y: number) =>
  image.evaluate(async (el, [x, y]) => {
    const img = el as HTMLImageElement
    await img.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    return ctx.getImageData(x! * canvas.width, y! * canvas.height, 1, 1).data[3]!
  }, [x, y])

async function addBase(page: Page) {
  await link(page, 'Basisbild wählen').click()
  await choosePhoto(page, await testPhoto(page, ['figur']))
  await button(page, 'Weiter').click()
  await ready(page)
  await page.getByLabel('Pinsel').fill('90')
  await paint(page, [[0.5, 0.1], [0.5, 0.9]])
  await paint(page, [[0.4, 0.25], [0.4, 0.9], [0.6, 0.9], [0.6, 0.25]])
  await button(page, 'Speichern').click()
  await expect(page.getByAltText('Dein Basisbild')).toBeVisible()
}

async function addGarment(page: Page, name: string, category: string, layers: string[], stroke: [number, number][]) {
  await link(page, 'Teil hinzufügen').click()
  await page.getByLabel('Name').fill(name)
  await button(page, category).click()
  await choosePhoto(page, await testPhoto(page, layers))
  await button(page, 'Weiter').click()
  await ready(page)
  await paint(page, stroke)
  await button(page, 'Speichern').click()
  await expect(page.getByRole('heading', { name: 'Anziehen' })).toBeAttached()
}

test('eigene Fotos: hinzufügen, anziehen, Variante, korrigieren, löschen', async ({ page }) => {
  await addBase(page)
  await addGarment(page, 'Hemd', 'Oberteile', ['figur', 'tshirt-darueber'], [[0.5, 0.3], [0.5, 0.45]])
  const layer = page.locator('[data-layer]')
  await expect(layer).toHaveAttribute('data-variant', 'darueber')
  expect(await opacityAt(layer, 0.5, 0.4)).toBe(255)
  expect(await opacityAt(layer, 0.5, 0.7)).toBe(0)

  // Platzhalter sind weg, die eigenen Bilder überstehen das Neuladen
  await page.reload()
  await expect(button(page, 'Jeans')).toHaveCount(0)
  await expect(layer).toHaveCount(1)
  expect(await opacityAt(layer, 0.5, 0.4)).toBe(255)

  // Zweite Variante
  await link(page, 'Fotos').click()
  await button(page, 'Hemd').click()
  await link(page, 'Variante hinzufügen').click()
  await expect(button(page, 'In der Hose')).toHaveAttribute('aria-pressed', 'true')
  await choosePhoto(page, await testPhoto(page, ['figur', 'tshirt-hose']))
  await button(page, 'Weiter').click()
  await ready(page)
  await paint(page, [[0.5, 0.3], [0.5, 0.38]])
  await button(page, 'Speichern').click()
  await expect(layer).toHaveAttribute('data-variant', 'in-der-hose')
  // Gemalt bis knapp 40 %, der Stoff reicht danach unter den Hosenbund
  expect(await opacityAt(layer, 0.5, 0.42)).toBe(255)
  await button(page, 'Darüber').click()
  await expect(layer).toHaveAttribute('data-variant', 'darueber')

  // Maske nachträglich korrigieren: unten etwas ergänzen
  await link(page, 'Fotos').click()
  await button(page, 'Hemd').click()
  await page.getByRole('listitem').filter({ hasText: 'Darüber' }).getByRole('link', { name: 'Korrigieren' }).click()
  await ready(page)
  await paint(page, [[0.5, 0.5], [0.5, 0.7]])
  await button(page, 'Speichern').click()
  await link(page, 'Anziehen').click()
  expect(await opacityAt(layer, 0.5, 0.4)).toBe(255)
  expect(await opacityAt(layer, 0.5, 0.7)).toBe(255)

  // Alles löschen bringt die Platzhalter zurück
  await link(page, 'Fotos').click()
  await button(page, 'Alle Fotos löschen').click()
  await button(page, 'Löschen').click()
  await expect(page.getByAltText('Gezeichnete Figur')).toBeVisible()
  await link(page, 'Anziehen').click()
  await expect(button(page, 'Jeans')).toBeVisible()
})

test('neue Fotos vom selben Stativ liegen sofort deckungsgleich', async ({ page }) => {
  const position = () =>
    page.locator('[role="img"] > div').first().evaluate((el) => {
      const { left, top, width } = (el as HTMLElement).style
      return [left, top, width]
    })
  await link(page, 'Basisbild wählen').click()
  await choosePhoto(page, await testPhoto(page, ['figur']))
  await page.getByLabel('Größe').fill('1.1')
  const base = await position()
  await button(page, 'Weiter').click()
  await ready(page)
  await paint(page, [[0.5, 0.2], [0.5, 0.8]])
  await button(page, 'Speichern').click()

  await link(page, 'Teil hinzufügen').click()
  await page.getByLabel('Name').fill('Jeans')
  await choosePhoto(page, await testPhoto(page, ['figur', 'jeans']))
  expect(await position()).toEqual(base)

  // Zurück geht genau einen Schritt zurück und behält die Eingaben
  await page.goBack()
  await expect(page.getByLabel('Name')).toHaveValue('Jeans')
})

test('Pinsel: rückgängig, entfernen, zoomen ohne zu malen', async ({ page, isMobile }) => {
  await link(page, 'Basisbild wählen').click()
  await choosePhoto(page, await testPhoto(page, ['figur']))
  await button(page, 'Weiter').click()
  await ready(page)
  const undo = button(page, 'Rückgängig')
  const pictureWidth = async () => (await page.getByRole('img', { name: 'Foto mit Maske' }).boundingBox())!.width

  await expect(undo).toBeDisabled()
  await button(page, 'Speichern').click()
  await expect(page.getByText('Es ist noch nichts ausgewählt.')).toBeVisible()

  await paint(page, [[0.5, 0.3], [0.5, 0.7]])
  await undo.click()
  await expect(undo).toBeDisabled()

  const before = await pictureWidth()
  if (isMobile) {
    const cdp = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', gap?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: gap === undefined ? [] : [{ x: 200 - gap, y: 200, id: 1 }, ...(gap > 0 ? [{ x: 200 + gap, y: 200, id: 2 }] : [])],
      })
    await touch('touchStart', 40)
    for (const gap of [50, 60, 80]) await touch('touchMove', gap)
    await touch('touchEnd')
  } else {
    await page.mouse.move(300, 300)
    await page.mouse.wheel(0, -300)
  }
  await expect.poll(pictureWidth).toBeGreaterThan(before * 1.5)
  await expect(undo).toBeDisabled()

  await paint(page, [[0.45, 0.45], [0.55, 0.45]])
  await button(page, 'Entfernen').click()
  await paint(page, [[0.5, 0.44], [0.5, 0.46]])
  await expect(undo).toBeEnabled()
})

test('erkennt Person und Kleidung automatisch', async ({ page, request }) => {
  const response = await request.get(SAMPLE, { timeout: 8000 }).catch(() => null)
  test.skip(!response?.ok(), 'Beispielbild nicht erreichbar')
  const photo = { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: await response!.body() }

  await link(page, 'Basisbild wählen').click()
  await choosePhoto(page, photo)
  await button(page, 'Weiter').click()
  await ready(page)
  await button(page, 'Speichern').click()
  const base = page.getByAltText('Dein Basisbild')
  await expect(base).toBeVisible()
  expect(await opacityAt(base, 0.5, 0.4)).toBe(255)
  expect(await opacityAt(base, 0.05, 0.05)).toBe(0)

  await link(page, 'Teil hinzufügen').click()
  await page.getByLabel('Name').fill('Jeans')
  await button(page, 'Hosen').click()
  await choosePhoto(page, photo)
  await button(page, 'Weiter').click()
  await ready(page)
  await button(page, 'Speichern').click()
  const jeans = page.locator('[data-layer]')
  await expect(jeans).toHaveCount(1)
  expect(await opacityAt(jeans, 0.42, 0.6)).toBeGreaterThan(200) // Oberschenkel
  expect(await opacityAt(jeans, 0.5, 0.3)).toBe(0) // Brust
  expect(await opacityAt(jeans, 0.5, 0.1)).toBe(0) // Gesicht
})

test('richtet Oberkörperfotos am Kopf aus', async ({ page, request }) => {
  const response = await request.get(SAMPLE, { timeout: 8000 }).catch(() => null)
  test.skip(!response?.ok(), 'Beispielbild nicht erreichbar')
  const sample = await response!.body()
  // Vom Scheitel bis zur Mitte der Oberschenkel, vergrößert wie mit Zoom aufgenommen
  const crop = { x: 87, y: 20, width: 465, height: 620 }
  const zoomed = await page.evaluate(
    async ({ base64, crop }) => {
      const img = new Image()
      img.src = `data:image/jpeg;base64,${base64}`
      await img.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: 1536, height: 2048 })
      canvas.getContext('2d')!.drawImage(img, crop.x, crop.y, crop.width, crop.height, 0, 0, 1536, 2048)
      return canvas.toDataURL('image/jpeg', 0.92).split(',')[1]!
    },
    { base64: sample.toString('base64'), crop },
  )
  /** Lage des Fotos in Prozent der Leinwand */
  const position = () =>
    page.locator('[role="img"] > div').first().evaluate((el) => {
      const { left, top, width } = (el as HTMLElement).style
      return { left: parseFloat(left), top: parseFloat(top), width: parseFloat(width) }
    })

  await link(page, 'Basisbild wählen').click()
  await choosePhoto(page, { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: sample })
  const base = await position()
  await button(page, 'Weiter').click()
  await ready(page)
  await button(page, 'Speichern').click()

  await link(page, 'Teil hinzufügen').click()
  await page.getByLabel('Name').fill('Shirt')
  await choosePhoto(page, { name: 'oben.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(zoomed, 'base64') })
  await expect(page.getByText('Achte auf Kopf und Schultern.')).toBeVisible()
  const found = await position()
  const unit = base.width / 638 // Prozent der Leinwandbreite je Pixel des Beispielbilds
  expect(Math.abs(found.width - crop.width * unit)).toBeLessThan(1)
  expect(Math.abs(found.left - (base.left + crop.x * unit))).toBeLessThan(1)
  expect(Math.abs(found.top - (base.top + (crop.y * unit * 2) / 3))).toBeLessThan(1)

  await button(page, 'Weiter').click()
  await ready(page)
  await button(page, 'Speichern').click()
  const shirt = page.locator('[data-layer]')
  await expect(shirt).toHaveCount(1)
  expect(await opacityAt(shirt, 0.5, 0.3)).toBeGreaterThan(200) // Brust
  expect(await opacityAt(shirt, 0.42, 0.6)).toBe(0) // Oberschenkel
})

test('die Seite darf keine fremden Adressen ansprechen', async ({ page }) => {
  const blocked = await page.evaluate(async () => {
    const violation = new Promise((resolve) => document.addEventListener('securitypolicyviolation', (e) => resolve(e.effectiveDirective), { once: true }))
    await fetch('https://example.com', { method: 'POST', body: 'x' }).catch(() => null)
    return violation
  })
  expect(blocked).toBe('connect-src')
  problems = [] // die Sperre selbst wird als Fehler gemeldet
})
