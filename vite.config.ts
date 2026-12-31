import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/**
 * Sperrt im veröffentlichten Build jede Verbindung zu fremden Adressen. Fotos können die
 * Seite damit technisch nicht verlassen, und MediaPipe kann keine Nutzungsdaten senden.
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
          "connect-src 'self' blob: data:",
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
  plugins: [react(), contentPolicy],
  assetsInclude: ['**/*.tflite'],
  // Platzhalter bleiben eigene Dateien, wie später die echten Bilder
  build: { assetsInlineLimit: 0 },
  test: { include: ['src/**/*.test.ts'] },
})
