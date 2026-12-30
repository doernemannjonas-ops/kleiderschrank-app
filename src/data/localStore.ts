import type { Fit, Outfit } from '../domain/types'
import { PLACEHOLDER_GARMENTS } from './placeholders'
import type { Draft, WardrobeStore } from './store'

const PREFIX = 'kleiderschrank.test.'

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

const write = (key: string, value: unknown) => localStorage.setItem(PREFIX + key, JSON.stringify(value))

/** Speicher für den Puppentest: nur in diesem Browser, nichts verlässt das Gerät. */
export const localStore: WardrobeStore = {
  loadGarments: async () => PLACEHOLDER_GARMENTS,
  loadFits: async () => read<Record<string, Fit>>('fits', {}),
  saveFit: async (key, fit) => write('fits', { ...read('fits', {}), [key]: fit }),
  loadOutfits: async () => read<Outfit[]>('outfits', []),
  saveOutfit: async (outfit) => {
    const others = read<Outfit[]>('outfits', []).filter((o) => o.id !== outfit.id)
    write('outfits', [outfit, ...others])
  },
  deleteOutfit: async (id) =>
    write('outfits', read<Outfit[]>('outfits', []).filter((o) => o.id !== id)),
  loadDraft: async () => read<Draft | null>('draft', null),
  saveDraft: async (draft) => write('draft', draft),
}
