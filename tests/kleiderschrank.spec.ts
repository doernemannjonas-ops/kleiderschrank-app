import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { enter, filesOf, opacityAt, PASSWORD, signIn, watchProblems } from './helfer'
import { productPhoto } from './testfoto'

const problems = watchProblems()
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const cards = (page: Page) => page.getByRole('article').getByRole('heading')

test('ohne Anmeldung gibt es nur die Anmeldeseite', async ({ page }) => {
  for (const view of ['', '#/anziehen', '#/einstellungen']) {
    await page.goto(`./${view}`)
    await expect(button(page, 'Anmelden')).toBeVisible()
    await expect(page.getByRole('navigation')).toHaveCount(0)
  }
  await expect(page.getByText(/registrieren|konto erstellen/i)).toHaveCount(0)

  await enter(page, 'gefuellt-ich@test.example', 'falsch')
  await expect(page.getByRole('alert')).toHaveText('E-Mail oder Passwort stimmt nicht.')
  problems.length = 0 // der Browser meldet die Ablehnung als Fehler
})

test('Abmelden löscht alles von diesem Gerät', async ({ page }) => {
  const email = await signIn(page, 'gefuellt')
  await expect(cards(page)).toHaveCount(5)
  await page.reload()
  await expect(cards(page)).toHaveCount(5)

  await link(page, 'Einstellungen').click()
  await expect(page.getByText(email)).toBeVisible()
  await button(page, 'Abmelden').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Abmelden' }).click()
  await expect(button(page, 'Anmelden')).toBeVisible()
  const left = await page.evaluate(async () => [...Object.keys(localStorage), ...(await indexedDB.databases()).map((d) => d.name)])
  expect(left).toEqual([])
})

test('sucht, filtert und merkt sich Favoriten', async ({ page }) => {
  await signIn(page, 'gefuellt')
  await expect(cards(page)).toHaveText(['Jeans', 'Weite Hose', 'T-Shirt', 'Pullover', 'Jacke'])

  await page.getByRole('searchbox').fill('wolle')
  await expect(cards(page)).toHaveText(['Pullover'])
  await page.getByRole('searchbox').fill('gibt es nicht')
  await button(page, 'Suche und Filter zurücksetzen').click()
  await expect(cards(page)).toHaveCount(5)

  await button(page, 'Hosen').click()
  await expect(cards(page)).toHaveText(['Jeans', 'Weite Hose'])
  await button(page, 'Alle').click()

  await button(page, 'Weite Hose als Favorit').click()
  await button(page, 'Filter').click()
  await button(page, 'Winter').click()
  await button(page, '3 Teile zeigen').click()
  await expect(cards(page)).toHaveText(['Jeans', 'Pullover', 'Jacke'])

  // Der Filter bleibt nach der Detailseite bestehen
  await link(page, 'Pullover Grau').click()
  await expect(page.getByRole('heading', { name: 'Pullover' })).toBeVisible()
  await page.goBack()
  await expect(cards(page)).toHaveCount(3)

  await button(page, 'Filter, 1 aktiv').click()
  await button(page, 'Filter zurücksetzen').click()
  await button(page, 'Nur Favoriten').click()
  await button(page, 'Blau').click()
  await expect(button(page, '0 Teile zeigen')).toBeVisible()
  await button(page, 'Blau').click()
  await button(page, '1 Teil zeigen').click()
  await expect(cards(page)).toHaveText(['Weite Hose'])
  await page.reload()
  await expect(button(page, 'Weite Hose als Favorit')).toHaveAttribute('aria-pressed', 'true')
})

test('Teil mit Produktfoto anlegen, prüfen, bearbeiten und löschen', async ({ page }) => {
  test.setTimeout(60_000)
  const email = await signIn(page, 'leer')
  await link(page, 'Teil hinzufügen').click()

  // Ohne Name und Kategorie wird nichts gespeichert
  await button(page, 'Speichern').click()
  await expect(page.getByRole('alert')).toHaveText('Gib dem Teil noch einen Namen.')
  await page.getByLabel('Name').fill('Grüner Pullover')
  await button(page, 'Speichern').click()
  await expect(page.getByRole('alert')).toHaveText('Wähle noch eine Kategorie.')
  await button(page, 'Oberteile').click()

  await page.getByLabel('Bild wählen').setInputFiles(await productPhoto(page, 'produkt-pullover'))
  await expect(page.getByRole('heading', { name: 'Hintergrund entfernen' })).toBeVisible()
  await expect(button(page, 'Übernehmen')).toBeEnabled({ timeout: 40_000 })
  await expect(page.getByText(/Nichts erkannt|fehlgeschlagen/)).toHaveCount(0)
  await button(page, 'Übernehmen').click()

  // Eingaben sind noch da, die Farbe ist vorgeschlagen
  await expect(page.getByLabel('Name')).toHaveValue('Grüner Pullover')
  await expect(page.getByText('Farbe (Vorschlag: Grün)')).toBeVisible()
  const preview = page.getByAltText('Produktbild')
  expect(await opacityAt(preview, 0.5, 0.5)).toBe(255)
  expect(await opacityAt(preview, 0.03, 0.03)).toBe(0)

  await page.getByLabel('Marke').fill('Beispielmarke')
  await page.getByLabel('Größe').fill('L')
  await button(page, 'Winter').click()
  await page.getByLabel('Pflegehinweise').fill('30 °C\nnicht in den Trockner')
  await page.getByLabel('Wählen', { exact: true }).setInputFiles(await productPhoto(page, 'produkt-jacke'))
  await expect(page.getByAltText('Etikett')).toBeVisible()
  await button(page, 'Speichern').click()

  await expect(page.getByRole('heading', { name: 'Grüner Pullover' })).toBeVisible()
  await expect(page.getByText('nicht in den Trockner')).toBeVisible()
  await expect(link(page, 'Zuerst dein Basisbild wählen')).toBeVisible()
  expect(await filesOf(page, email)).toHaveLength(3)

  // Bearbeiten: Ausschnitt korrigieren ersetzt die Bilder, die alten verschwinden
  await link(page, 'Bearbeiten').click()
  await page.getByLabel('Größe').fill('XL')
  await button(page, 'Ausschnitt korrigieren').click()
  await expect(button(page, 'Übernehmen')).toBeEnabled()
  await button(page, 'Übernehmen').click()
  await button(page, 'Speichern').click()
  await expect(page.getByText('XL', { exact: true })).toBeVisible()
  await expect.poll(async () => (await filesOf(page, email)).length).toBe(3)

  await page.goBack()
  await expect(cards(page)).toHaveText(['Grüner Pullover'])
  await page.reload()
  await link(page, 'Grüner Pullover Beispielmarke · Grün · Größe XL').click()
  await button(page, 'Teil löschen').click()
  await button(page, 'Löschen').click()
  await expect(page.getByText('Dein Kleiderschrank ist noch leer')).toBeVisible()
  await expect.poll(async () => (await filesOf(page, email)).length).toBe(0)
})

test('freigestellte Bilder behalten ihren Umriss', async ({ page }) => {
  await signIn(page, 'leer')
  await link(page, 'Teil hinzufügen').click()
  const buffer = readFileSync(new URL('./platzhalter/produkt-tshirt.webp', import.meta.url))
  await page.getByLabel('Bild wählen').setInputFiles({ name: 'frei.webp', mimeType: 'image/webp', buffer })
  await expect(button(page, 'Übernehmen')).toBeEnabled({ timeout: 5000 })
  await button(page, 'Übernehmen').click()
  await expect(page.getByText('Farbe (Vorschlag: Weiß)')).toBeVisible()
  expect(await opacityAt(page.getByAltText('Produktbild'), 0.5, 0.05)).toBe(0)
})

test('Fehler beim Speichern verliert keine Eingaben und lässt keine Reste zurück', async ({ page }) => {
  const email = await signIn(page, 'leer')
  await link(page, 'Teil hinzufügen').click()
  await page.getByLabel('Name').fill('Hemd')
  await button(page, 'Oberteile').click()
  await page.getByLabel('Wählen', { exact: true }).setInputFiles(await productPhoto(page, 'produkt-tshirt'))
  await expect(page.getByAltText('Etikett')).toBeVisible()

  await page.route('**/rest/v1/garments*', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 500, json: { message: 'kaputt' } }) : route.fallback()))
  await button(page, 'Speichern').click()
  await expect(page.getByRole('alert')).toHaveText('Das hat nicht geklappt. Versuche es gleich noch einmal.')
  await expect(page.getByLabel('Name')).toHaveValue('Hemd')
  await expect.poll(async () => (await filesOf(page, email)).length).toBe(0)

  await page.unroute('**/rest/v1/garments*')
  await button(page, 'Speichern').click()
  await expect(page.getByRole('heading', { name: 'Hemd' })).toBeVisible()
  problems.length = 0
})

test('Backup herunterladen und in ein leeres Konto einspielen', async ({ page, browser }) => {
  await signIn(page, 'gefuellt')
  await link(page, 'Anziehen').click()
  await button(page, 'Jeans').click()
  await button(page, 'Speichern').click()
  await page.getByLabel('Name').fill('Alltag')
  await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await link(page, 'Einstellungen').click()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Backup herunterladen').click()])
  expect(download.suggestedFilename()).toMatch(/^kleiderschrank-\d{4}-\d{2}-\d{2}\.zip$/)
  const file = await download.path()

  const other = await browser.newPage()
  const email = await signIn(other, 'leer')
  await link(other, 'Einstellungen').click()
  await other.getByLabel('Backup einspielen').setInputFiles({ name: 'falsch.zip', mimeType: 'application/zip', buffer: Buffer.from('kein Backup') })
  await expect(other.getByRole('alert')).toHaveText('Diese Datei ist kein Backup dieser App.')
  await other.getByLabel('Backup einspielen').setInputFiles({ name: 'backup.zip', mimeType: 'application/zip', buffer: readFileSync(file) })
  await expect(other.getByRole('alert')).toHaveText('Backup eingespielt.', { timeout: 20_000 })

  await link(other, 'Kleidung').click()
  await expect(cards(other)).toHaveText(['Jeans', 'Weite Hose', 'T-Shirt', 'Pullover', 'Jacke'])
  await link(other, 'Outfits').click()
  await button(other, 'Alltag öffnen').click()
  await expect(other.locator('[data-layer="jeans"]')).toHaveCount(1)
  expect(await opacityAt(other.locator('[data-layer="jeans"]'), 0.42, 0.7)).toBe(255)

  // Ein zweites Mal ändert nichts
  const before = await filesOf(other, email)
  await link(other, 'Einstellungen').click()
  await other.getByLabel('Backup einspielen').setInputFiles({ name: 'backup.zip', mimeType: 'application/zip', buffer: readFileSync(file) })
  await expect(other.getByRole('alert')).toHaveText('Backup eingespielt.')
  expect(await filesOf(other, email)).toEqual(before)
  await other.close()
})

test('übernimmt Fotos aus der Testphase ins Konto', async ({ page }) => {
  await page.goto('./')
  // So lagen die Daten im Browser, bevor es Konten gab
  await page.evaluate(async (base64) => {
    const picture = await (await fetch(`data:image/webp;base64,${base64}`)).blob()
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open('kleiderschrank', 1)
      request.onupgradeneeded = () => ['base', 'garments'].forEach((s) => request.result.createObjectStore(s))
      request.onsuccess = () => resolve(request.result)
    })
    const files = { photo: picture, cutout: picture }
    const setup = { photoSize: { width: 3, height: 4 }, placement: { x: 0, y: 0, scale: 1 }, body: null }
    const transaction = database.transaction(['base', 'garments'], 'readwrite')
    transaction.objectStore('base').put({ ...files, setup }, 'basis')
    transaction.objectStore('garments').put(
      {
        id: 'alt-1', name: 'Alte Hose', category: 'bottoms', createdAt: '2026-01-01T00:00:00Z',
        variants: [{ id: 'standard', label: 'Standard', anchor: { x: 0.5, y: 0.6 }, ...files, product: picture }],
      },
      'alt-1',
    )
    await new Promise((resolve) => (transaction.oncomplete = resolve))
    database.close()
    localStorage.setItem('kleiderschrank.test.fits', JSON.stringify({ 'alt-1/standard': { x: 0.01, y: 0, scale: 1.1 } }))
    localStorage.setItem('kleiderschrank.test.outfits', JSON.stringify([
      { id: 'o1', name: 'Alt', layers: [{ garmentId: 'alt-1', variantId: 'standard' }], updatedAt: '2026-01-01T00:00:00Z' },
      { id: 'o2', name: 'Nur Platzhalter', layers: [{ garmentId: 'jeans', variantId: 'standard' }], updatedAt: '2026-01-01T00:00:00Z' },
    ]))
  }, readFileSync(new URL('./platzhalter/jeans.webp', import.meta.url)).toString('base64'))

  await enter(page, `leer-${crypto.randomUUID()}@test.example`)
  await expect(page.getByText('noch dein Basisbild und 1 Teil')).toBeVisible()
  await button(page, 'In dein Konto übernehmen').click()
  await expect(cards(page)).toHaveText(['Alte Hose'])
  await expect(button(page, 'In dein Konto übernehmen')).toHaveCount(0)

  await link(page, 'Outfits').click()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await button(page, 'Alt öffnen').click()
  await expect(page.locator('[data-layer="alt-1"]')).toHaveCSS('transform', /matrix\(1\.1/)
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toEqual(['kleiderschrank-konto'])
})

test('Passwort ändern', async ({ page }) => {
  const email = await signIn(page, 'leer')
  await link(page, 'Einstellungen').click()
  await button(page, 'Passwort ändern').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Neues Passwort').fill('zu kurz')
  await expect(dialog.getByRole('button', { name: 'Passwort ändern' })).toBeDisabled()
  await dialog.getByLabel('Neues Passwort').fill('ein-neues-passwort')
  await dialog.getByRole('button', { name: 'Passwort ändern' }).click()
  await expect(page.getByRole('alert')).toHaveText('Passwort geändert.')

  await button(page, 'Abmelden').click()
  await dialog.getByRole('button', { name: 'Abmelden' }).click()
  await enter(page, email, PASSWORD)
  await expect(page.getByRole('alert')).toHaveText('E-Mail oder Passwort stimmt nicht.')
  await enter(page, email, 'ein-neues-passwort')
  await expect(page.getByRole('navigation')).toBeVisible()
  problems.length = 0
})

test.describe('als App', () => {
  test.use({ serviceWorkers: 'allow' })

  test('startet auch ohne Netz mit Kleidung und Puppe', async ({ page, context }) => {
    await signIn(page, 'gefuellt')
    await link(page, 'Anziehen').click()
    await button(page, 'Jeans').click()
    await expect(page.locator('[data-layer="jeans"]')).toHaveAttribute('src', /^blob:/)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await expect.poll(() => page.evaluate(async () => (await (await caches.open('kleiderschrank-app')).keys()).length)).toBeGreaterThan(4)
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

    await context.setOffline(true)
    await page.reload()
    expect(await opacityAt(page.locator('[data-layer="jeans"]'), 0.42, 0.7)).toBe(255)
    await link(page, 'Kleidung').click()
    await expect(cards(page)).toHaveCount(5)
    // Ändern geht erst wieder mit Netz, und das sagt die App auch
    await button(page, 'Jeans als Favorit').click()
    await expect(page.getByRole('alert')).toHaveText('Keine Verbindung. Es wurde nichts gespeichert.')
    await expect(button(page, 'Jeans als Favorit')).toHaveAttribute('aria-pressed', 'false')
    problems.length = 0
  })

  test('erfüllt die Vorgaben zum Installieren', async ({ page, request }) => {
    await page.goto('./')
    const address = await page.locator('link[rel=manifest]').evaluate((l) => (l as HTMLLinkElement).href)
    const manifest = await (await request.get(address)).json()
    expect(manifest).toMatchObject({ display: 'standalone', start_url: './' })
    for (const icon of manifest.icons) {
      const response = await request.get(new URL(icon.src, address).href)
      expect(response.headers()['content-type'], icon.src).toBe('image/png')
    }
  })
})
