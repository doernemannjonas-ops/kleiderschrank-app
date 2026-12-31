import { useSyncExternalStore } from 'react'

interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>
}

let offer: InstallPrompt | null = null
let notify = () => {}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault() // der Knopf in den Einstellungen ersetzt den Hinweis des Browsers
  offer = event as InstallPrompt
  notify()
})
window.addEventListener('appinstalled', () => {
  offer = null
  notify()
})

const subscribe = (listener: () => void) => {
  notify = listener
  return () => (notify = () => {})
}

export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches

/** Startet die Installation, null solange der Browser keine anbietet. */
export function useInstall(): (() => void) | null {
  const current = useSyncExternalStore(subscribe, () => offer)
  return current && (() => void current.prompt())
}

/** Damit die App auch ohne Netz startet. Im Entwicklungsserver gibt es keinen Service Worker. */
export function registerServiceWorker() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator)
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((error: unknown) => console.warn(error))
}
