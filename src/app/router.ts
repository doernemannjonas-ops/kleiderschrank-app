import { useSyncExternalStore } from 'react'

export type Route =
  | { view: 'wardrobe' }
  | { view: 'garment'; garmentId: string }
  /** Neues Teil oder vorhandenes bearbeiten. isCutting = gerade wird das Produktfoto ausgeschnitten */
  | { view: 'form'; garmentId?: string; isCutting?: boolean }
  | { view: 'dress' }
  | { view: 'outfits' }
  | { view: 'settings' }
  | { view: 'adjust'; garmentId: string }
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
    case 'wardrobe': return '#/'
    case 'garment': return `#/teil/${encodeURIComponent(route.garmentId)}`
    case 'form': {
      const form = route.garmentId ? `#/teil/${encodeURIComponent(route.garmentId)}/bearbeiten` : '#/neu'
      return route.isCutting ? `${form}/bild` : form
    }
    case 'dress': return '#/anziehen'
    case 'outfits': return '#/outfits'
    case 'settings': return '#/einstellungen'
    case 'adjust': return `#/anpassen/${encodeURIComponent(route.garmentId)}`
    case 'editor': return `#/foto/${encodeURIComponent(route.target)}/${route.step}`
  }
}

function parse(hash: string): Route {
  const [view, id, step, more] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
  if (view === 'teil' && id)
    return step === 'bearbeiten' ? { view: 'form', garmentId: id, isCutting: more === 'bild' } : { view: 'garment', garmentId: id }
  if (view === 'neu') return { view: 'form', isCutting: id === 'bild' }
  if (view === 'anziehen') return { view: 'dress' }
  if (view === 'outfits') return { view }
  if (view === 'einstellungen') return { view: 'settings' }
  if (view === 'foto' && id) return { view: 'editor', target: id, step: EDITOR_STEPS.find((s) => s === step) ?? 'foto' }
  if (view === 'anpassen' && id) return { view: 'adjust', garmentId: id }
  return { view: 'wardrobe' }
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

/** Wie die Zurück-Geste. Direkt aufgerufene Ansichten führen zum Kleiderschrank. */
export const goBack = () => (movedInApp ? window.history.back() : redirect({ view: 'wardrobe' }))

/** Verlässt mehrere Schritte auf einmal. */
export function leaveSteps(count: number) {
  if (!movedInApp || window.history.length <= count) return redirect({ view: 'wardrobe' })
  window.history.go(-count)
}
