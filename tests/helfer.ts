import { expect, test, type Locator, type Page } from '@playwright/test'

const SUPABASE = 'http://localhost:4174'
export const PASSWORD = 'richtiges-passwort'

/** Lässt jeden Test scheitern, der Fehler meldet oder fremde Adressen anspricht. */
export function watchProblems(): string[] {
  const problems: string[] = []
  test.beforeEach(({ page }) => {
    problems.length = 0
    // MediaPipe meldet Startinformationen als Fehlerausgabe, das ist keine Störung
    page.on('console', (m) => m.type() === 'error' && !m.text().includes('XNNPACK') && problems.push(m.text()))
    page.on('pageerror', (e) => problems.push(e.message))
    page.on('request', (r) => !/^(http:\/\/localhost:417[34]|data:|blob:)/.test(r.url()) && problems.push(`Fremder Abruf: ${r.url()}`))
  })
  test.afterEach(() => expect(problems).toEqual([]))
  return problems
}

/** Meldet sich mit einem frischen Konto an, leer oder mit Beispielkleidung. Liefert die E-Mail. */
export async function signIn(page: Page, kind: 'leer' | 'gefuellt'): Promise<string> {
  const email = `${kind}-${crypto.randomUUID()}@test.example`
  await page.goto('./')
  await enter(page, email)
  await expect(page.getByRole('navigation')).toBeVisible()
  return email
}

export async function enter(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill(password)
  await page.getByRole('button', { name: 'Anmelden' }).click()
}

/** Dateien, die im Speicher des Kontos liegen */
export const filesOf = async (page: Page, email: string): Promise<string[]> =>
  (await page.request.get(`${SUPABASE}/dateien/${encodeURIComponent(email)}`)).json()

/** Deckkraft eines gezeigten Bildes an einer Stelle (Anteil des Bildes) */
export const opacityAt = (image: Locator, x: number, y: number) =>
  image.evaluate(async (el, [x, y]) => {
    const img = el as HTMLImageElement
    while (!img.src) await new Promise((resolve) => setTimeout(resolve, 20))
    await img.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    return ctx.getImageData(x! * canvas.width, y! * canvas.height, 1, 1).data[3]!
  }, [x, y])
