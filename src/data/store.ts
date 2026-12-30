import type { Fit, Garment, Layer, Outfit } from '../domain/types'

/**
 * Schnittstelle zum Speicher. Im Test liegt alles im Browser (localStore),
 * später tritt Supabase an dieselbe Stelle, ohne dass sich die Oberfläche ändert.
 */
export interface WardrobeStore {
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
}

export interface Draft {
  layers: Layer[]
  /** Geöffnetes Outfit, falls vorhanden */
  outfitId: string | null
}

export const fitKey = (garmentId: string, variantId: string) => `${garmentId}/${variantId}`
