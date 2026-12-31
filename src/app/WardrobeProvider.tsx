import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { addMissing, type Collection } from '../data/collection'
import { deviceNotes } from '../data/deviceCache'
import type { Pictures } from '../data/pictures'
import type { BaseSetup, Draft, GarmentChange, NewVariant, StoredPicture, Wardrobe, WardrobeStore } from '../data/store'
import * as compose from '../domain/outfit'
import type { Category, Fit, Garment, Layer, Outfit } from '../domain/types'
import { useAction } from './notices'
import { PicturesContext } from '../components/Picture'

const EMPTY_DRAFT: Draft = { layers: [], outfitId: null }
const DRAFT = 'entwurf'

function useWardrobeState(store: WardrobeStore, wardrobe: Wardrobe, setWardrobe: (change: (w: Wardrobe) => Wardrobe) => void) {
  const { base, baseSetup, garments, outfits } = wardrobe
  const catalog = useMemo(() => compose.createCatalog(garments), [garments])
  const [draft, setDraft] = useState<Draft>(() => deviceNotes.read<Draft>(DRAFT) ?? EMPTY_DRAFT)
  const { run } = useAction()

  useEffect(() => deviceNotes.write(DRAFT, draft), [draft])

  const setLayers = (change: (layers: Layer[]) => Layer[]) => setDraft((d) => ({ ...d, layers: change(d.layers) }))
  /** Übernimmt den Stand, den der Speicher nach einer Änderung liefert. */
  const apply = async (change: Promise<Wardrobe>) => {
    const next = await change
    setWardrobe(() => next)
    return next
  }
  const wear = (garment: Garment, variantId: string, all: compose.Catalog) =>
    setLayers((layers) => {
      const worn = layers.some((l) => l.garmentId === garment.id) ? layers : compose.putOn(layers, garment, all)
      return compose.setVariant(worn, garment.id, variantId, all)
    })

  const openOutfit = outfits.find((o) => o.id === draft.outfitId) ?? null

  return {
    base,
    baseSetup,
    garments,
    catalog,
    outfits,
    layers: draft.layers,
    /** Outfit, das gerade geöffnet ist */
    openOutfit,
    isChanged: openOutfit !== null && !compose.sameLayers(openOutfit.layers, draft.layers),
    store,

    toggle: (garment: Garment) =>
      setLayers((layers) =>
        layers.some((l) => l.garmentId === garment.id)
          ? compose.takeOff(layers, garment.id)
          : compose.putOn(layers, garment, catalog),
      ),
    wear: (garment: Garment, variantId: string) => wear(garment, variantId, catalog),
    setVariant: (garmentId: string, variantId: string) =>
      setLayers((layers) => compose.setVariant(layers, garmentId, variantId, catalog)),
    /** Nächstes Teil dieser Kategorie anziehen */
    cycle: (category: Category, step: 1 | -1) =>
      setLayers((layers) => compose.cycle(layers, category, step, garments, catalog)),
    shuffle: () => setDraft((d) => ({ layers: compose.shuffle(d.layers, garments, catalog), outfitId: null })),
    moveLayer: (garmentId: string, step: 1 | -1) => setLayers((layers) => compose.moveLayer(layers, garmentId, step)),
    resetOrder: () => setLayers((layers) => compose.defaultOrder(layers, catalog)),
    startNew: () => setDraft(EMPTY_DRAFT),

    /** Übernimmt fehlende Teile, Bilder und Outfits aus einer anderen Quelle. */
    addMissing: async (collection: Collection, onProgress: (done: number, total: number) => void) => {
      try {
        await addMissing(store, collection, onProgress)
      } finally {
        await apply(store.refresh()).catch(() => null) // zeigt auch, was vor einem Abbruch schon ankam
      }
    },

    saveGarment: (change: GarmentChange) => apply(store.saveGarment(change)),
    toggleFavorite: (garment: Garment) => {
      const mark = (favorite: boolean) =>
        setWardrobe((w) => ({ ...w, garments: w.garments.map((g) => (g.id === garment.id ? { ...g, favorite } : g)) }))
      mark(!garment.favorite) // sofort sichtbar, bei einem Fehler zurück
      void run(() => apply(store.saveFavorite(garment.id, !garment.favorite))).then((ok) => ok || mark(garment.favorite))
    },
    deleteGarment: async (garmentId: string) => {
      await apply(store.deleteGarment(garmentId))
      setLayers((layers) => compose.takeOff(layers, garmentId))
    },

    /** Speichert ein Bild zu einem Teil und zieht es der Figur gleich an. */
    saveVariant: async (change: NewVariant) => {
      const next = await apply(store.saveVariant(change))
      const garment = next.garments.find((g) => g.id === change.garment.id)
      if (garment) wear(garment, change.variant.id, compose.createCatalog(next.garments))
    },
    deleteVariant: (garmentId: string, variantId: string) => apply(store.deleteVariant(garmentId, variantId)),
    saveFit: (garmentId: string, variantId: string, fit: Fit) => apply(store.saveFit(garmentId, variantId, fit)),
    saveBase: (picture: StoredPicture, setup: BaseSetup) => apply(store.saveBase(picture, setup)),

    /** Speichert die aktuelle Kombination, mit id als Änderung, sonst als neues Outfit. */
    saveOutfit: async (name: string, id: string = crypto.randomUUID()) => {
      await apply(store.saveOutfit({ id, name, layers: draft.layers, updatedAt: new Date().toISOString() }))
      setDraft((d) => ({ ...d, outfitId: id }))
    },
    showOutfit: (outfit: Outfit) => setDraft({ layers: outfit.layers, outfitId: outfit.id }),
    renameOutfit: (outfit: Outfit, name: string) => apply(store.saveOutfit({ ...outfit, name })),
    deleteOutfit: async (id: string) => {
      await apply(store.deleteOutfit(id))
      setDraft((d) => (d.outfitId === id ? { ...d, outfitId: null } : d))
    },
  }
}

const Context = createContext<ReturnType<typeof useWardrobeState> | null>(null)

export function useWardrobe() {
  const value = use(Context)
  if (!value) throw new Error('useWardrobe braucht einen WardrobeProvider')
  return value
}

/** So alt darf der Stand sein, bevor die App ihn beim Zurückkehren erneuert */
const FRESH_MS = 30_000

interface Props {
  store: WardrobeStore
  pictures: Pictures
  /** Solange noch nichts da ist, mit retry nach einem Fehler */
  fallback: (retry: (() => void) | null) => ReactNode
  children: ReactNode
}

/** Zeigt zuerst die Kopie vom Gerät und holt im Hintergrund den aktuellen Stand. */
export function WardrobeProvider({ store, pictures, fallback, children }: Props) {
  const [wardrobe, setWardrobe] = useState<Wardrobe | null>(null)
  const [failed, setFailed] = useState(false)

  const refresh = useCallback(async () => {
    setFailed(false)
    try {
      setWardrobe(await store.refresh())
    } catch (error) {
      console.warn(error)
      setFailed(true)
    }
  }, [store])

  useEffect(() => {
    let last = Date.now()
    void store.restore().then((copy) => {
      if (copy) setWardrobe(copy)
      return refresh()
    })
    // Zurück in der App oder wieder online: Änderungen von anderen Geräten holen
    const renew = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < FRESH_MS) return
      last = Date.now()
      void refresh()
    }
    const reconnect = () => void refresh()
    document.addEventListener('visibilitychange', renew)
    window.addEventListener('online', reconnect)
    return () => {
      document.removeEventListener('visibilitychange', renew)
      window.removeEventListener('online', reconnect)
    }
  }, [store, refresh])

  if (!wardrobe) return fallback(failed ? () => void refresh() : null)
  return (
    <PicturesContext value={pictures}>
      <Loaded store={store} wardrobe={wardrobe} setWardrobe={(change) => setWardrobe((w) => w && change(w))}>
        {children}
      </Loaded>
    </PicturesContext>
  )
}

interface LoadedProps {
  store: WardrobeStore
  wardrobe: Wardrobe
  setWardrobe: (change: (w: Wardrobe) => Wardrobe) => void
  children: ReactNode
}

function Loaded({ store, wardrobe, setWardrobe, children }: LoadedProps) {
  return <Context value={useWardrobeState(store, wardrobe, setWardrobe)}>{children}</Context>
}
