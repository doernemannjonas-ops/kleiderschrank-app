import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { serviceWorker } from './pwa/plugin'
import { PROJECT } from './src/data/project'

/**
 * Erlaubt im veröffentlichten Build nur Verbindungen zur Seite selbst und zum eigenen
 * Supabase-Projekt. Fotos können damit technisch nirgendwo anders landen, und MediaPipe
 * kann keine Nutzungsdaten senden.
 */
const contentPolicy: Plugin = {
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: [
          "default-src 'self'",
          "script-src 'self' 'wasm-unsafe-eval'",
          "img-src 'self' blob: data:",
          `connect-src 'self' blob: data: ${process.env.VITE_SUPABASE_URL ?? PROJECT.url}`,
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
        ].join('; '),
      },
    },
  ],
}

export default defineConfig({
  // Unterordner der GitHub-Pages-Adresse
  base: '/kleiderschrank-app/',
  plugins: [react(), contentPolicy, serviceWorker],
  assetsInclude: ['**/*.tflite', '**/*.task'],
  // Bilder bleiben eigene Dateien, das entlastet den Programmcode
  build: { assetsInlineLimit: 0 },
  test: { include: ['src/**/*.test.ts'] },
})
