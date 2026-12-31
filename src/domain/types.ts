/** Alle Ebenen haben exakt diese Größe, das Basisbild eingeschlossen. */
export const CANVAS = { width: 1200, height: 1800 }

export type Category = 'bottoms' | 'shoes' | 'tops' | 'jackets' | 'accessories'

/** Von unten nach oben: zugleich die Standard-Reihenfolge der Ebenen. */
export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'bottoms', label: 'Hosen' },
  { id: 'shoes', label: 'Schuhe' },
  { id: 'tops', label: 'Oberteile' },
  { id: 'jackets', label: 'Jacken' },
  { id: 'accessories', label: 'Accessoires' },
]

/** Verschiebung als Anteil der Leinwand, Größe als Faktor. */
export interface Fit {
  x: number
  y: number
  scale: number
}

export interface Variant {
  id: string
  label: string
  /** Transparentes Bild in Leinwandgröße */
  image: string
  /** Mitte des Kleidungsstücks (Anteil der Leinwand), Bezugspunkt fürs Skalieren */
  anchor: { x: number; y: number }
  /** In die Hose gesteckt: liegt unter der Hose, damit der Bund sauber abschließt */
  tucked?: boolean
}

export interface Garment {
  id: string
  name: string
  category: Category
  productImage: string
  /** Die erste Variante ist der Standard */
  variants: [Variant, ...Variant[]]
}

/** Das feste Bild von dir, freigestellt in Leinwandgröße */
export interface BasePicture {
  image: string
  /** Gezeichnete Figur, solange noch kein eigenes Bild da ist */
  isPlaceholder: boolean
}

export interface Layer {
  garmentId: string
  variantId: string
}

export interface Outfit {
  id: string
  name: string
  /** Von unten nach oben, ohne Basisbild */
  layers: Layer[]
  updatedAt: string
}
