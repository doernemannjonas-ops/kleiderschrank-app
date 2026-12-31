import { defineConfig, devices } from '@playwright/test'

const URL = 'http://localhost:4173/kleiderschrank-app/'
/** Nachgebautes Supabase aus tests/supabase, damit Tests nie echte Daten berühren */
const SUPABASE = 'http://localhost:4174'

export default defineConfig({
  testDir: 'tests',
  // Der Service Worker hat einen eigenen Test. Sonst würde er Abrufe vor den Prüfungen verstecken.
  use: { baseURL: URL, locale: 'de-DE', serviceWorkers: 'block' },
  webServer: [
    { command: 'node tests/supabase/server.ts', url: `${SUPABASE}/bereit` },
    {
      command: 'npm run build -- --outDir dist-test && npm run preview -- --outDir dist-test --port 4173 --strictPort',
      env: { VITE_SUPABASE_URL: SUPABASE },
      url: URL,
    },
  ],
  projects: [
    {
      // Google Pixel 8a: 412 x 915 dp, abzüglich Status- und Adressleiste von Chrome
      name: 'pixel-8a',
      use: { ...devices['Pixel 7'], viewport: { width: 412, height: 760 }, deviceScaleFactor: 2.625 },
    },
    { name: 'laptop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
})
