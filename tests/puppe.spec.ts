import { expect, test, type Page } from '@playwright/test'

const worn = (page: Page) =>
  page.locator('[role="img"] [data-layer]').evaluateAll((layers) => layers.map((l) => `${(l as HTMLElement).dataset.layer}/${(l as HTMLElement).dataset.variant}`))

const pick = async (page: Page, category: string, item: string) => {
  await page.getByRole('group', { name: 'Kategorie' }).getByRole('button', { name: category }).click()
  await page.getByRole('button', { name: item, exact: true }).click()
}

const transformOf = (page: Page, garment: string) =>
  page.locator(`[data-layer="${garment}"]`).evaluate((el) => (el as HTMLElement).style.transform)

let problems: string[] = []
test.beforeEach(async ({ page }) => {
  problems = []
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(e.message))
  // Der Test darf nichts nach außen senden
  page.on('request', (r) => !/^(http:\/\/localhost:4173|data:|blob:)/.test(r.url()) && problems.push(`Fremder Abruf: ${r.url()}`))
  await page.goto('./')
})
test.afterEach(() => expect(problems).toEqual([]))

test('kombiniert, wechselt und zieht aus', async ({ page }) => {
  await pick(page, 'Jacken', 'Jacke')
  await pick(page, 'Oberteile', 'T-Shirt')
  await pick(page, 'Hosen', 'Jeans')
  expect(await worn(page)).toEqual(['jeans/standard', 'tshirt/darueber', 'jacke/offen'])

  await pick(page, 'Hosen', 'Weite Hose')
  expect(await worn(page)).toEqual(['weite-hose/standard', 'tshirt/darueber', 'jacke/offen'])

  await pick(page, 'Hosen', 'Weite Hose')
  expect(await worn(page)).toEqual(['tshirt/darueber', 'jacke/offen'])
})

test('wechselt Varianten und steckt das Shirt in die Hose', async ({ page }) => {
  await pick(page, 'Hosen', 'Jeans')
  await pick(page, 'Oberteile', 'T-Shirt')
  await page.getByRole('button', { name: 'In der Hose' }).click()
  expect(await worn(page)).toEqual(['tshirt/in-der-hose', 'jeans/standard'])

  await pick(page, 'Jacken', 'Jacke')
  await page.getByRole('button', { name: 'Geschlossen' }).click()
  expect(await worn(page)).toEqual(['tshirt/in-der-hose', 'jeans/standard', 'jacke/zu'])
})

test('ändert die Reihenfolge der Ebenen nur für dieses Outfit', async ({ page, isMobile }) => {
  await pick(page, 'Hosen', 'Jeans')
  await pick(page, 'Oberteile', 'Pullover')
  if (isMobile) await page.getByRole('button', { name: 'Ebenen' }).click()
  await page.getByRole('button', { name: 'Jeans nach oben' }).click()
  expect(await worn(page)).toEqual(['pullover/darueber', 'jeans/standard'])
  await page.getByRole('button', { name: 'Standard-Reihenfolge' }).click()
  expect(await worn(page)).toEqual(['jeans/standard', 'pullover/darueber'])
})

test('speichert die Passform dauerhaft und verwirft bei Abbrechen', async ({ page }) => {
  await pick(page, 'Oberteile', 'Pullover')
  await page.getByRole('link', { name: 'Anpassen' }).click()
  const stage = page.getByRole('application')
  const box = (await stage.boundingBox())!
  await page.mouse.move(box.x + 150, box.y + 150)
  await page.mouse.down()
  await page.mouse.move(box.x + 180, box.y + 130, { steps: 4 })
  await page.mouse.up()
  await page.getByLabel('Größe').fill('1.1')
  await page.getByRole('button', { name: 'Speichern' }).click()

  const saved = await transformOf(page, 'pullover')
  expect(saved).toMatch(/translate\(\d.*%, -\d.*%\) scale\(1\.1\)/)
  await page.reload()
  expect(await transformOf(page, 'pullover')).toBe(saved)

  // Die andere Variante hat ein eigenes Bild und deshalb eine eigene Passform
  await page.getByRole('group', { name: 'Kategorie' }).getByRole('button', { name: 'Oberteile' }).click()
  await page.getByRole('button', { name: 'In der Hose' }).click()
  expect(await transformOf(page, 'pullover')).toBe('translate(0%, 0%) scale(1)')
  await page.getByRole('button', { name: 'Darüber' }).click()

  await page.getByRole('link', { name: 'Anpassen' }).click()
  await page.getByRole('application').press('ArrowRight')
  await page.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(page.getByRole('heading', { name: 'Anziehen' })).toBeAttached()
  expect(await transformOf(page, 'pullover')).toBe(saved)
})

test('zwei Finger ändern die Größe', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'nur mit Touch')
  await pick(page, 'Oberteile', 'T-Shirt')
  await page.getByRole('link', { name: 'Anpassen' }).click()
  await page.getByRole('application').waitFor()
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', gap: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: 200 - gap, y: 200, id: 1 }, { x: 200 + gap, y: 200, id: 2 }],
    })
  await touch('touchStart', 50)
  for (const gap of [52, 55, 58, 60]) await touch('touchMove', gap)
  await touch('touchEnd', 0)
  const scale = Number((await transformOf(page, 'tshirt')).match(/scale\((.+)\)/)![1])
  expect(scale).toBeCloseTo(1.2, 1)
})

test('speichert, öffnet, ändert, benennt und löscht Outfits', async ({ page }) => {
  const nav = page.getByRole('navigation')
  await pick(page, 'Hosen', 'Jeans')
  await pick(page, 'Oberteile', 'T-Shirt')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.getByLabel('Name').fill('Alltag')
  await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('status')).toHaveText('Alltag')

  await page.getByRole('button', { name: 'Leeren' }).click()
  expect(await worn(page)).toEqual([])
  await page.reload()

  await nav.getByRole('link', { name: 'Outfits' }).click()
  await page.getByRole('button', { name: 'Alltag öffnen' }).click()
  await expect(page.getByRole('status')).toHaveText('Alltag')
  expect(await worn(page)).toEqual(['jeans/standard', 'tshirt/darueber'])

  await pick(page, 'Jacken', 'Jacke')
  await expect(page.getByRole('status')).toContainText('Geändert')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.getByLabel('Name').fill('Alltag mit Jacke')
  await page.getByRole('button', { name: 'Als neues Outfit speichern' }).click()

  await nav.getByRole('link', { name: 'Outfits' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(2)

  await page.getByRole('button', { name: 'Alltag bearbeiten', exact: true }).click()
  await page.getByLabel('Name').fill('Uni')
  await page.getByRole('button', { name: 'Name speichern' }).click()
  await page.getByRole('button', { name: 'Uni bearbeiten' }).click()
  await page.getByRole('button', { name: 'Outfit löschen' }).click()
  await page.getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await page.reload()
  await expect(page.getByText('Alltag mit Jacke')).toBeVisible()
})

test('Zurück führt aus dem Anpassen und aus Dialogen zur Puppe', async ({ page }) => {
  await pick(page, 'Hosen', 'Jeans')
  await page.getByRole('link', { name: 'Anpassen' }).click()
  await page.getByRole('application').waitFor()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Anziehen' })).toBeAttached()

  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('nichts läuft seitlich aus dem Bild', async ({ page }) => {
  for (const width of [360, 412, 768, 899, 900, 1440]) {
    await page.setViewportSize({ width, height: 700 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})
