import { defineConfig, devices } from '@playwright/test'

const URL = 'http://localhost:4173/kleiderschrank-app/'

export default defineConfig({
  testDir: 'tests',
  use: { baseURL: URL, locale: 'de-DE' },
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: URL },
  projects: [
    {
      // Google Pixel 8a: 412 x 915 dp, abzüglich Status- und Adressleiste von Chrome
      name: 'pixel-8a',
      use: { ...devices['Pixel 7'], viewport: { width: 412, height: 760 }, deviceScaleFactor: 2.625 },
    },
    { name: 'laptop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
})
