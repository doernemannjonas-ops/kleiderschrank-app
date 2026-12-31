import type { BodyBox } from '../cutout/parts'
import type { Placement, Size } from '../cutout/placement'
import type { BasePicture, Category, Fit, Garment, GarmentDetails, Layer, Outfit } from '../domain/types'

/** Alles, was zum Kleiderschrank gehört. Bilder sind nur Verweise und werden einzeln geladen. */
export interface Wardrobe {
  base: BasePicture
  /** Wie das Basisbild aufgenommen wurde, damit neue Fotos deckungsgleich liegen */
  baseSetup: BaseSetup | null
  /** Neueste zuerst */
  garments: Garment[]
  /** Zuletzt geänderte zuerst */
  outfits: Outfit[]
}

/** Schnittstelle zum Speicher. Jede Änderung liefert den neuen Stand. */
export interface WardrobeStore {
  /** Kopie von diesem Gerät für den schnellen Start, null beim ersten Mal */
  restore(): Promise<Wardrobe | null>
  /** Aktueller Stand aus dem Konto */
  refresh(): Promise<Wardrobe>

  saveGarment(garment: GarmentChange): Promise<Wardrobe>
  saveFavorite(id: string, favorite: boolean): Promise<Wardrobe>
  deleteGarment(id: string): Promise<Wardrobe>

  saveVariant(variant: NewVariant): Promise<Wardrobe>
  saveFit(garmentId: string, variantId: string, fit: Fit): Promise<Wardrobe>
  deleteVariant(garmentId: string, variantId: string): Promise<Wardrobe>

  saveBase(picture: StoredPicture, setup: BaseSetup): Promise<Wardrobe>
  saveOutfit(outfit: Outfit): Promise<Wardrobe>
  deleteOutfit(id: string): Promise<Wardrobe>

  /** Foto und Ausschnitt zum Nachbearbeiten. Ohne garmentId das Basisbild. */
  loadPicture(garmentId?: string, variantId?: string): Promise<StoredPicture | null>
  /** Alle Dateien einer Variante, für das Backup */
  loadVariant(garmentId: string, variantId: string): Promise<VariantFiles>
  /** Produktfoto und Ausschnitt, null ohne eigenes Produktfoto */
  loadProduct(garmentId: string): Promise<StoredPicture | null>
  /** Bild vom Etikett */
  loadLabel(garmentId: string): Promise<Blob | null>
}

/** Zuletzt gezeigte Kombination. Bleibt auf dem Gerät. */
export interface Draft {
  layers: Layer[]
  /** Geöffnetes Outfit, falls vorhanden */
  outfitId: string | null
}

export interface StoredPicture {
  /** Foto mit Hintergrund */
  photo: Blob
  /** Dasselbe Bild in derselben Größe, freigestellt */
  cutout: Blob
}

export interface BaseSetup {
  photoSize: Size
  placement: Placement
  /** Lage des Körpers auf der Leinwand */
  body: BodyBox | null
}

export interface GarmentChange {
  id: string
  details: GarmentDetails
  /** Neues Bild, null entfernt das vorhandene, undefined lässt es */
  product?: StoredPicture | null
  label?: Blob | null
  /** Nur beim Einspielen eines Backups */
  favorite?: boolean
  createdAt?: string
}

export interface VariantFiles extends StoredPicture {
  product: Blob
  /** Bild für die Puppe, falls es vom reinen Ausschnitt abweicht */
  layer?: Blob
}

export interface NewVariant extends VariantFiles {
  garment: { id: string; name: string; category: Category }
  variant: { id: string; label: string; tucked: boolean; anchor: { x: number; y: number } }
  /** undefined behält die vorhandene Passform */
  fit?: Fit
}
