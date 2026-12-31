import type { BodyBox } from '../cutout/parts'
import type { Placement, Size } from '../cutout/placement'
import type { BasePicture, Category, Fit, Garment, Layer, Outfit } from '../domain/types'

/**
 * Schnittstelle zum Speicher. Im Test liegt alles im Browser (localStore),
 * später tritt Supabase an dieselbe Stelle, ohne dass sich die Oberfläche ändert.
 */
export interface WardrobeStore {
  loadBase(): Promise<BasePicture>
  loadGarments(): Promise<Garment[]>
  /** Passform pro Variante, Schlüssel siehe fitKey */
  loadFits(): Promise<Record<string, Fit>>
  saveFit(key: string, fit: Fit): Promise<void>
  loadOutfits(): Promise<Outfit[]>
  saveOutfit(outfit: Outfit): Promise<void>
  deleteOutfit(id: string): Promise<void>
  /** Zuletzt gezeigte Kombination, damit die App dort weitermacht */
  loadDraft(): Promise<Draft | null>
  saveDraft(draft: Draft): Promise<void>

  /** Foto und Ausschnitt zum Nachbearbeiten. Ohne garmentId das Basisbild. */
  loadPicture(garmentId?: string, variantId?: string): Promise<StoredPicture | null>
  /** Wie das Basisbild aufgenommen wurde, damit neue Fotos deckungsgleich liegen */
  loadBaseSetup(): Promise<BaseSetup | null>
  saveBase(picture: StoredPicture, setup: BaseSetup): Promise<void>
  saveVariant(variant: NewVariant): Promise<void>
  deleteVariant(garmentId: string, variantId: string): Promise<void>
  deleteGarment(garmentId: string): Promise<void>
  /** Löscht Basisbild und alle eigenen Teile von diesem Gerät */
  deletePictures(): Promise<void>
}

export interface Draft {
  layers: Layer[]
  /** Geöffnetes Outfit, falls vorhanden */
  outfitId: string | null
}

export interface StoredPicture {
  /** Zugeschnittenes Foto in Leinwandgröße, mit Hintergrund */
  photo: Blob
  /** Dasselbe Bild, freigestellt */
  cutout: Blob
}

export interface BaseSetup {
  photoSize: Size
  placement: Placement
  /** Lage des Körpers auf der Leinwand */
  body: BodyBox | null
}

export interface NewVariant extends StoredPicture {
  garment: { id: string; name: string; category: Category }
  variant: { id: string; label: string; tucked: boolean; anchor: { x: number; y: number } }
  product: Blob
  /** Bild für die Puppe, falls es vom reinen Ausschnitt abweicht */
  layer?: Blob
}

export const fitKey = (garmentId: string, variantId: string) => `${garmentId}/${variantId}`
