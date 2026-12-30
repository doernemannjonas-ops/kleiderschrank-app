import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fitKey, type Draft, type WardrobeStore } from '../data/store'
import * as compose from '../domain/outfit'
import type { Fit, Garment, Layer, Outfit } from '../domain/types'

interface State {
  garments: Garment[]
  fits: Record<string, Fit>
  outfits: Outfit[]
  draft: Draft
}

const EMPTY_DRAFT: Draft = { layers: [], outfitId: null }

function useWardrobeState(store: WardrobeStore, state: State, setState: (update: (s: State) => State) => void) {
  const catalog = useMemo(() => compose.createCatalog(state.garments), [state.garments])
  const { draft, outfits, fits, garments } = state

  useEffect(() => {
    void store.saveDraft(draft)
  }, [store, draft])

  const setLayers = (change: (layers: Layer[]) => Layer[]) =>
    setState((s) => ({ ...s, draft: { ...s.draft, layers: change(s.draft.layers) } }))

  const putOutfit = async (outfit: Outfit) => {
    await store.saveOutfit(outfit)
    setState((s) => ({ ...s, outfits: [outfit, ...s.outfits.filter((o) => o.id !== outfit.id)] }))
  }

  const openOutfit = outfits.find((o) => o.id === draft.outfitId) ?? null

  return {
    garments,
    catalog,
    fits,
    outfits,
    layers: draft.layers,
    /** Outfit, das gerade geöffnet ist */
    openOutfit,
    isChanged: openOutfit !== null && !compose.sameLayers(openOutfit.layers, draft.layers),

    toggle: (garment: Garment) =>
      setLayers((layers) =>
        layers.some((l) => l.garmentId === garment.id)
          ? compose.takeOff(layers, garment.id)
          : compose.putOn(layers, garment, catalog),
      ),
    setVariant: (garmentId: string, variantId: string) =>
      setLayers((layers) => compose.setVariant(layers, garmentId, variantId, catalog)),
    moveLayer: (garmentId: string, step: 1 | -1) =>
      setLayers((layers) => compose.moveLayer(layers, garmentId, step)),
    resetOrder: () => setLayers((layers) => compose.defaultOrder(layers, catalog)),
    startNew: () => setState((s) => ({ ...s, draft: EMPTY_DRAFT })),

    saveFit: async (garmentId: string, variantId: string, fit: Fit) => {
      const key = fitKey(garmentId, variantId)
      await store.saveFit(key, fit)
      setState((s) => ({ ...s, fits: { ...s.fits, [key]: fit } }))
    },

    /** Speichert die aktuelle Kombination, mit id als Änderung, sonst als neues Outfit. */
    saveOutfit: async (name: string, id?: string) => {
      const outfit = { id: id ?? crypto.randomUUID(), name, layers: draft.layers, updatedAt: new Date().toISOString() }
      await putOutfit(outfit)
      setState((s) => ({ ...s, draft: { ...s.draft, outfitId: outfit.id } }))
    },
    showOutfit: (outfit: Outfit) =>
      setState((s) => ({ ...s, draft: { layers: outfit.layers, outfitId: outfit.id } })),
    renameOutfit: (outfit: Outfit, name: string) => putOutfit({ ...outfit, name }),
    deleteOutfit: async (id: string) => {
      await store.deleteOutfit(id)
      setState((s) => ({
        ...s,
        outfits: s.outfits.filter((o) => o.id !== id),
        draft: s.draft.outfitId === id ? { ...s.draft, outfitId: null } : s.draft,
      }))
    },
  }
}

const Context = createContext<ReturnType<typeof useWardrobeState> | null>(null)

export function useWardrobe() {
  const value = use(Context)
  if (!value) throw new Error('useWardrobe braucht einen WardrobeProvider')
  return value
}

export function WardrobeProvider({ store, children }: { store: WardrobeStore; children: ReactNode }) {
  const [initial, setInitial] = useState<State | null>(null)

  useEffect(() => {
    let active = true
    void Promise.all([store.loadGarments(), store.loadFits(), store.loadOutfits(), store.loadDraft()]).then(
      ([garments, fits, outfits, draft]) => {
        if (active) setInitial({ garments, fits, outfits, draft: draft ?? EMPTY_DRAFT })
      },
    )
    return () => {
      active = false
    }
  }, [store])

  return initial && <Loaded store={store} initial={initial}>{children}</Loaded>
}

function Loaded({ store, initial, children }: { store: WardrobeStore; initial: State; children: ReactNode }) {
  const [state, setState] = useState(initial)
  return <Context value={useWardrobeState(store, state, setState)}>{children}</Context>
}
