import { readFileSync } from 'node:fs'
import type { Account, Row } from './server.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url))
const anchors = JSON.parse(read('../platzhalter/anker.json').toString()) as Record<string, { x: number; y: number }>

const GARMENTS: { id: string; name: string; category: string; details: Row; variants: [id: string, label: string, file: string, tucked?: boolean][] }[] = [
  { id: 'jeans', name: 'Jeans', category: 'bottoms', details: { color: 'blue', brand: 'Beispiel' }, variants: [['standard', 'Standard', 'jeans']] },
  { id: 'weite-hose', name: 'Weite Hose', category: 'bottoms', details: { color: 'beige', seasons: ['summer'] }, variants: [['standard', 'Standard', 'weite-hose']] },
  {
    id: 'tshirt', name: 'T-Shirt', category: 'tops', details: { color: 'white', seasons: ['spring', 'summer'], size: 'M' },
    variants: [['darueber', 'Darüber', 'tshirt-darueber'], ['in-der-hose', 'In der Hose', 'tshirt-hose', true]],
  },
  {
    id: 'pullover', name: 'Pullover', category: 'tops', details: { color: 'gray', seasons: ['autumn', 'winter'], material: 'Wolle' },
    variants: [['darueber', 'Darüber', 'pullover-darueber'], ['in-der-hose', 'In der Hose', 'pullover-hose', true]],
  },
  { id: 'jacke', name: 'Jacke', category: 'jackets', details: { color: 'navy' }, variants: [['offen', 'Offen', 'jacke-offen'], ['zu', 'Geschlossen', 'jacke-zu']] },
]

/** Füllt ein Konto mit den gezeichneten Platzhaltern: Figur, zwei Hosen, zwei Oberteile, eine Jacke. */
export function example(account: Account, files: Map<string, { type: string; data: Buffer }>) {
  const add = (name: string, folder = '../platzhalter') => {
    const path = `${account.id}/teile/${name}.webp`
    files.set(path, { type: 'image/webp', data: read(`${folder}/${name}.webp`) })
    return path
  }
  const figure = add('figur', '../../src/assets/platzhalter')
  account.tables.base_pictures!.push({
    user_id: account.id,
    photo_path: figure,
    cutout_path: figure,
    setup: { photoSize: { width: 1536, height: 2048 }, placement: { x: -168, y: -124, scale: 1 }, body: { top: 0.047, bottom: 0.965, headX: 0.5 } },
  })
  GARMENTS.forEach(({ id, name, category, details, variants }, index) => {
    const product = add(`produkt-${id}`)
    account.tables.garments!.push({
      id, name, category, brand: '', material: '', size: '', seasons: [], care: '', note: '', favorite: false,
      product_path: null, product_photo_path: null, label_path: null, ...details,
      // Das erste Teil ist das neueste
      created_at: `2026-01-0${9 - index}T12:00:00Z`,
    })
    variants.forEach(([variant, label, file, tucked = false], order) => {
      const image = add(file)
      account.tables.garment_variants!.push({
        garment_id: id, id: variant, label, tucked, fit_x: 0, fit_y: 0, fit_scale: 1,
        anchor_x: anchors[file]!.x, anchor_y: anchors[file]!.y,
        photo_path: figure, cutout_path: image, layer_path: tucked ? image : null, product_path: product,
        created_at: `2026-01-01T12:00:0${order}Z`,
      })
    })
  })
}
