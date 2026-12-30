import { useSyncExternalStore } from 'react'

export type Route =
  | { view: 'dress' }
  | { view: 'outfits' }
  | { view: 'adjust'; garmentId: string }

/** Adressen nach dem # funktionieren auf GitHub Pages ohne Serverregeln. */
export const href = (route: Route) =>
  route.view === 'dress' ? '#/' : route.view === 'outfits' ? '#/outfits' : `#/anpassen/${encodeURIComponent(route.garmentId)}`

function parse(hash: string): Route {
  const [view, id] = hash.replace(/^#\/?/, '').split('/')
  if (view === 'outfits') return { view }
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
