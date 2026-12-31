import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fitKey, type BaseSetup, type Draft, type NewVariant, type StoredPicture, type WardrobeStore } from '../data/store'
import * as compose from '../domain/outfit'
import { NEUTRAL_FIT } from '../domain/fit'
import type { BasePicture, Fit, Garment, Layer, Outfit } from '../domain/types'

interface State {
  base: BasePicture
  garments: Garment[]
  fits: Record<string, Fit>
  outfits: Outfit[]
  draft: Draft
}

const EMPTY_DRAFT: Draft = { layers: [], outfitId: null }

function useWardrobeState(store: WardrobeStore, state: State, setState: (update: (s: State) => State) => void) {
  const catalog = useMemo(() => compose.createCatalog(state.garments), [state.garments])
  const { base, draft, outfits, fits, garments } = state

  useEffect(() => {
    void store.saveDraft(draft)
  }, [store, draft])

  const setLayers = (change: (layers: Layer[]) => Layer[]) =>
    setState((s) => ({ ...s, draft: { ...s.draft, layers: change(s.draft.layers) } }))

  const putOutfit = async (outfit: Outfit) => {
    await store.saveOutfit(outfit)
    setState((s) => ({ ...s, outfits: [outfit, ...s.outfits.filter((o) => o.id !== outfit.id)] }))
  }

  /** Nach Änderungen an Fotos: Bilder neu laden, wahlweise mit neuer Kombination */
  const reloadPictures = async (change: (layers: Layer[], catalog: compose.Catalog) => Layer[] = (l) => l) => {
    const [nextBase, nextGarments] = await Promise.all([store.loadBase(), store.loadGarments()])
    setState((s) => ({
      ...s,
      base: nextBase,
      garments: nextGarments,
      draft: { ...s.draft, layers: change(s.draft.layers, compose.createCatalog(nextGarments)) },
    }))
  }

  const saveFit = async (garmentId: string, variantId: string, fit: Fit) => {
    const key = fitKey(garmentId, variantId)
    await store.saveFit(key, fit)
    setState((s) => ({ ...s, fits: { ...s.fits, [key]: fit } }))
  }

  const openOutfit = outfits.find((o) => o.id === draft.outfitId) ?? null

  return {
    base,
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

    saveFit,

    loadPicture: store.loadPicture,
    loadBaseSetup: store.loadBaseSetup,
    saveBase: async (picture: StoredPicture, setup: BaseSetup) => {
      await store.saveBase(picture, setup)
      // Beim Wechsel auf das eigene Bild verschwinden die Platzhalter, also auch ihre Kombination
      await reloadPictures(base.isPlaceholder ? () => [] : undefined)
    },
    /** Speichert ein Bild zu einem Teil und zieht es der Figur gleich an. */
    saveVariant: async (next: NewVariant, isNewPhoto: boolean) => {
      await store.saveVariant(next)
      // Ein neues Foto wurde frisch ausgerichtet, die alte Passform gilt dafür nicht mehr
      if (isNewPhoto) await saveFit(next.garment.id, next.variant.id, NEUTRAL_FIT)
      await reloadPictures((layers, nextCatalog) => {
        const garment = nextCatalog.get(next.garment.id)
        if (!garment) return layers
        const worn = layers.some((l) => l.garmentId === garment.id) ? layers : compose.putOn(layers, garment, nextCatalog)
        return compose.setVariant(worn, garment.id, next.variant.id, nextCatalog)
      })
    },
    deleteVariant: async (garmentId: string, variantId: string) => {
      await store.deleteVariant(garmentId, variantId)
      await reloadPictures()
    },
    deleteGarment: async (garmentId: string) => {
      await store.deleteGarment(garmentId)
      await reloadPictures((layers) => compose.takeOff(layers, garmentId))
    },
    deletePictures: async () => {
      await store.deletePictures()
      await reloadPictures(() => [])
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
    void Promise.all([
      store.loadBase(), store.loadGarments(), store.loadFits(), store.loadOutfits(), store.loadDraft(),
    ]).then(([base, garments, fits, outfits, draft]) => {
      if (active) setInitial({ base, garments, fits, outfits, draft: draft ?? EMPTY_DRAFT })
    })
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
