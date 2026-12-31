import { colorLabel } from './colors'
import { CATEGORIES, type Category, type Garment, type Season } from './types'

export interface GarmentFilter {
  text: string
  category: Category | null
  colors: string[]
  seasons: Season[]
  onlyFavorites: boolean
}

export const NO_FILTER: GarmentFilter = { text: '', category: null, colors: [], seasons: [], onlyFavorites: false }

/** Groß und klein, Umlaute und Akzente sollen beim Suchen keine Rolle spielen. */
const simplify = (text: string) => text.toLowerCase().replaceAll('ß', 'ss').normalize('NFD').replace(/\p{M}/gu, '')

const searchable = (g: Garment) =>
  simplify([g.name, g.brand, colorLabel(g.color), g.material, g.size, g.note, CATEGORIES.find((c) => c.id === g.category)!.label].join(' '))

/** Jedes eingetippte Wort muss vorkommen. Ohne Jahreszeit passt ein Teil das ganze Jahr. */
export function filterGarments(garments: Garment[], filter: GarmentFilter): Garment[] {
  const words = simplify(filter.text).split(/\s+/).filter(Boolean)
  return garments.filter((g) => {
    const text = words.length > 0 ? searchable(g) : ''
    return (
      (!filter.category || g.category === filter.category) &&
      (filter.colors.length === 0 || filter.colors.includes(g.color)) &&
      (filter.seasons.length === 0 || g.seasons.length === 0 || filter.seasons.some((s) => g.seasons.includes(s))) &&
      (!filter.onlyFavorites || g.favorite) &&
      words.every((word) => text.includes(word))
    )
  })
}

/** Anzahl der Filter im Dialog, ohne Suche und Kategorie */
export const countFilters = (filter: GarmentFilter) =>
  filter.colors.length + filter.seasons.length + (filter.onlyFavorites ? 1 : 0)
