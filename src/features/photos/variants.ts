import type { Category } from '../../domain/types'

export interface VariantChoice {
  id: string
  label: string
  tucked: boolean
}

const STANDARD: VariantChoice = { id: 'standard', label: 'Standard', tucked: false }

const BY_CATEGORY: Partial<Record<Category, VariantChoice[]>> = {
  tops: [
    { id: 'darueber', label: 'Darüber', tucked: false },
    { id: 'in-der-hose', label: 'In der Hose', tucked: true },
  ],
  jackets: [
    { id: 'offen', label: 'Offen', tucked: false },
    { id: 'zu', label: 'Geschlossen', tucked: false },
  ],
}

export const variantChoices = (category: Category): VariantChoice[] => BY_CATEGORY[category] ?? [STANDARD]
