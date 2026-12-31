import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

/** Erkennung und Modelle sind groß. Sie werden erst gespeichert, wenn sie gebraucht werden. */
const ON_DEMAND = /\.(wasm|tflite|task)$|vision_/

/** Erzeugt den Service Worker mit der Liste aller Dateien dieses Builds. */
export const serviceWorker: Plugin = {
  name: 'service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((file) => file.startsWith('assets/'))
    const lists = { APP_FILES: files, START_FILES: files.filter((file) => !ON_DEMAND.test(file)) }
    const constants = Object.entries(lists).map(([name, value]) => `const ${name} = ${JSON.stringify(value)}\n`)
    const source = constants.join('') + readFileSync(new URL('./serviceWorker.js', import.meta.url), 'utf8')
    this.emitFile({ type: 'asset', fileName: 'sw.js', source })
  },
}
