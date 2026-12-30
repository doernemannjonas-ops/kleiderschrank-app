import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Unterordner der GitHub-Pages-Adresse
  base: '/kleiderschrank-app/',
  plugins: [react()],
  // Platzhalter bleiben eigene Dateien, wie später die echten Bilder
  build: { assetsInlineLimit: 0 },
  test: { include: ['src/**/*.test.ts'] },
})
