import type { BasePicture, Garment, Variant } from '../domain/types'
import anchors from '../assets/platzhalter/anker.json'

const files = import.meta.glob<string>('../assets/platzhalter/*.webp', { eager: true, query: '?url', import: 'default' })

function image(name: string): string {
  const url = files[`../assets/platzhalter/${name}.webp`]
  if (!url) throw new Error(`Platzhalter fehlt: ${name}`)
  return url
}

const variant = (id: string, label: string, file: keyof typeof anchors, tucked = false): Variant => ({
  id, label, image: image(file), anchor: anchors[file], tucked,
})

export const PLACEHOLDER_BASE: BasePicture = { image: image('figur'), isPlaceholder: true }

export const PLACEHOLDER_GARMENTS: Garment[] = [
  {
    id: 'jeans', name: 'Jeans', category: 'bottoms', productImage: image('produkt-jeans'),
    variants: [variant('standard', 'Standard', 'jeans')],
  },
  {
    id: 'weite-hose', name: 'Weite Hose', category: 'bottoms', productImage: image('produkt-weite-hose'),
    variants: [variant('standard', 'Standard', 'weite-hose')],
  },
  {
    id: 'tshirt', name: 'T-Shirt', category: 'tops', productImage: image('produkt-tshirt'),
    variants: [
      variant('darueber', 'Darüber', 'tshirt-darueber'),
      variant('in-der-hose', 'In der Hose', 'tshirt-hose', true),
    ],
  },
  {
    id: 'pullover', name: 'Pullover', category: 'tops', productImage: image('produkt-pullover'),
    variants: [
      variant('darueber', 'Darüber', 'pullover-darueber'),
      variant('in-der-hose', 'In der Hose', 'pullover-hose', true),
    ],
  },
  {
    id: 'jacke', name: 'Jacke', category: 'jackets', productImage: image('produkt-jacke'),
    variants: [variant('offen', 'Offen', 'jacke-offen'), variant('zu', 'Geschlossen', 'jacke-zu')],
  },
]
