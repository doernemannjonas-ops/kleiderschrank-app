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

/**
 * Verweis auf ein Bild: ein Pfad im privaten Speicher oder die Adresse eines mitgelieferten Bildes.
 * Angezeigt wird er mit der Komponente Picture.
 */
export type ImageRef = string

export interface Variant {
  id: string
  label: string
  /** Transparentes Bild in Leinwandgröße */
  image: ImageRef
  /** Dasselbe ohne den nach unten verlängerten Saum: für ein Oberteil in der Hose, wenn keine Hose darüber liegt */
  plainImage: ImageRef
  /** Lage und Größe auf der Puppe, einmal angepasst und dann dauerhaft gültig */
  fit: Fit
  /** Mitte des Kleidungsstücks (Anteil der Leinwand), Bezugspunkt fürs Skalieren */
  anchor: { x: number; y: number }
  /** In die Hose gesteckt: liegt unter der Hose, damit der Bund sauber abschließt */
  tucked?: boolean
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

export const SEASONS: { id: Season; label: string }[] = [
  { id: 'spring', label: 'Frühling' },
  { id: 'summer', label: 'Sommer' },
  { id: 'autumn', label: 'Herbst' },
  { id: 'winter', label: 'Winter' },
]

/** Alles, was man zu einem Teil eintragen kann */
export interface GarmentDetails {
  name: string
  category: Category
  brand: string
  /** Kennung aus COLORS, leer = keine Angabe */
  color: string
  material: string
  size: string
  /** Leer = ganzjährig */
  seasons: Season[]
  care: string
  note: string
}

export interface Garment extends GarmentDetails {
  id: string
  favorite: boolean
  /** Freigestellt und mittig, null solange es kein Bild gibt */
  productImage: ImageRef | null
  /** Eigenes Produktfoto statt des Bildes am Körper */
  hasProductPhoto: boolean
  labelImage: ImageRef | null
  /** Bilder am Körper. Die erste Variante ist der Standard, ohne Variante ist das Teil nicht anziehbar. */
  variants: Variant[]
  createdAt: string
}

/** Das feste Bild von dir, freigestellt in Leinwandgröße */
export interface BasePicture {
  image: ImageRef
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
