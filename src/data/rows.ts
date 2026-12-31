import figure from '../assets/platzhalter/figur.webp'
import type { BasePicture, Category, Garment, Layer, Outfit, Season, Variant } from '../domain/types'
import type { BaseSetup, Wardrobe } from './store'

/** Zeilen der Tabellen, siehe supabase/migrations. Bilder stehen als Pfad im Speicher. */
export interface GarmentRow {
  id: string
  name: string
  category: Category
  brand: string
  color: string
  material: string
  size: string
  seasons: Season[]
  care: string
  note: string
  favorite: boolean
  product_path: string | null
  product_photo_path: string | null
  label_path: string | null
  created_at: string
}

export interface VariantRow {
  garment_id: string
  id: string
  label: string
  tucked: boolean
  anchor_x: number
  anchor_y: number
  fit_x: number
  fit_y: number
  fit_scale: number
  photo_path: string
  cutout_path: string
  layer_path: string | null
  product_path: string
  created_at: string
}

export interface BaseRow {
  photo_path: string
  cutout_path: string
  setup: BaseSetup
}

export interface OutfitRow {
  id: string
  name: string
  layers: Layer[]
  updated_at: string
}

export interface Rows {
  garments: GarmentRow[]
  variants: VariantRow[]
  base: BaseRow | null
  outfits: OutfitRow[]
}

export const NO_ROWS: Rows = { garments: [], variants: [], base: null, outfits: [] }

export const PLACEHOLDER_BASE: BasePicture = { image: figure, isPlaceholder: true }

const toVariant = (row: VariantRow): Variant => ({
  id: row.id,
  label: row.label,
  tucked: row.tucked,
  image: row.layer_path ?? row.cutout_path,
  plainImage: row.cutout_path,
  anchor: { x: row.anchor_x, y: row.anchor_y },
  fit: { x: row.fit_x, y: row.fit_y, scale: row.fit_scale },
})

function toGarment(row: GarmentRow, variants: VariantRow[]): Garment {
  const { id, name, category, brand, color, material, size, seasons, care, note, favorite } = row
  return {
    id, name, category, brand, color, material, size, seasons, care, note, favorite,
    productImage: row.product_path ?? variants[0]?.product_path ?? null,
    hasProductPhoto: row.product_path !== null,
    labelImage: row.label_path,
    variants: variants.map(toVariant),
    createdAt: row.created_at,
  }
}

const toOutfit = ({ id, name, layers, updated_at }: OutfitRow): Outfit => ({ id, name, layers, updatedAt: updated_at })

export function toWardrobe({ garments, variants, base, outfits }: Rows): Wardrobe {
  const oldestFirst = variants.toSorted((a, b) => a.created_at.localeCompare(b.created_at))
  return {
    base: base ? { image: base.cutout_path, isPlaceholder: false } : PLACEHOLDER_BASE,
    baseSetup: base?.setup ?? null,
    garments: garments
      .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
      .map((row) => toGarment(row, oldestFirst.filter((v) => v.garment_id === row.id))),
    outfits: outfits.toSorted((a, b) => b.updated_at.localeCompare(a.updated_at)).map(toOutfit),
  }
}

export const garmentPaths = (row: GarmentRow) => present([row.product_path, row.product_photo_path, row.label_path])
export const variantPaths = (row: VariantRow) => present([row.photo_path, row.cutout_path, row.layer_path, row.product_path])
export const allPaths = ({ garments, variants, base }: Rows) =>
  new Set([...garments.flatMap(garmentPaths), ...variants.flatMap(variantPaths), ...(base ? [base.photo_path, base.cutout_path] : [])])

const present = (paths: (string | null)[]) => paths.filter((path) => path !== null)
