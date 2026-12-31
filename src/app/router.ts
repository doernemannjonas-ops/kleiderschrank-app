import { useSyncExternalStore } from 'react'

export type Route =
  | { view: 'dress' }
  | { view: 'outfits' }
  | { view: 'adjust'; garmentId: string }
  | { view: 'photos' }
  | { view: 'editor'; target: string; step: EditorStep }

/** Schritte beim Hinzufügen eines Bildes. Als Adresse, damit „Zurück“ einen Schritt zurückgeht. */
export const EDITOR_STEPS = ['foto', 'ausrichten', 'ausschneiden'] as const
export type EditorStep = (typeof EDITOR_STEPS)[number]

/** Was bearbeitet wird: das Basisbild, ein neues Teil oder Teil und Variante. */
export const BASE_TARGET = 'basis'
export const NEW_TARGET = 'neu'
export const pictureTarget = (garmentId: string, variantId?: string) =>
  variantId ? `${garmentId}~${variantId}` : garmentId

/** Adressen nach dem # funktionieren auf GitHub Pages ohne Serverregeln. */
export function href(route: Route): string {
  switch (route.view) {
    case 'dress': return '#/'
    case 'outfits': return '#/outfits'
    case 'photos': return '#/fotos'
    case 'adjust': return `#/anpassen/${encodeURIComponent(route.garmentId)}`
    case 'editor': return `#/foto/${encodeURIComponent(route.target)}/${route.step}`
  }
}

function parse(hash: string): Route {
  const [view, id, step] = hash.replace(/^#\/?/, '').split('/')
  if (view === 'outfits') return { view }
  if (view === 'fotos') return { view: 'photos' }
  if (view === 'foto' && id)
    return { view: 'editor', target: decodeURIComponent(id), step: EDITOR_STEPS.find((s) => s === step) ?? 'foto' }
  if (view === 'anpassen' && id) return { view: 'adjust', garmentId: decodeURIComponent(id) }
  return { view: 'dress' }
}

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

export const useRoute = () => parse(useSyncExternalStore(subscribe, () => window.location.hash))

export const navigate = (route: Route) => {
  window.location.hash = href(route)
}

/** Ersetzt die aktuelle Adresse, ohne einen Eintrag im Verlauf zu hinterlassen. */
export const redirect = (route: Route) => window.location.replace(href(route))

let movedInApp = false
window.addEventListener('hashchange', () => {
  movedInApp = true
})

/** Wie die Zurück-Geste. Direkt aufgerufene Ansichten führen zur Anziehpuppe. */
export const goBack = () => (movedInApp ? window.history.back() : redirect({ view: 'dress' }))

/** Verlässt mehrere Schritte auf einmal und öffnet danach bei Bedarf eine andere Ansicht. */
export function leaveSteps(count: number, next?: Route) {
  if (!movedInApp || window.history.length <= count) return redirect(next ?? { view: 'dress' })
  if (next) window.addEventListener('popstate', () => navigate(next), { once: true })
  window.history.go(-count)
}
