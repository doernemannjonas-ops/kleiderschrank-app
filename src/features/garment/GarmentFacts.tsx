import { colorLabel } from '../../domain/colors'
import { CATEGORIES, SEASONS, type Garment } from '../../domain/types'
import styles from './GarmentFacts.module.css'

/** Angaben zum Teil. Was nicht ausgefüllt ist, erscheint nicht. */
export function GarmentFacts({ garment }: { garment: Garment }) {
  const seasons = SEASONS.filter((s) => garment.seasons.includes(s.id)).map((s) => s.label)
  const facts = [
    ['Kategorie', CATEGORIES.find((c) => c.id === garment.category)!.label],
    ['Farbe', colorLabel(garment.color)],
    ['Größe', garment.size],
    ['Material', garment.material],
    ['Jahreszeit', seasons.length === SEASONS.length ? 'Ganzjährig' : seasons.join(', ')],
    ['Pflege', garment.care],
    ['Notiz', garment.note],
  ].filter(([, value]) => value)
  return (
    <dl className={styles.facts}>
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
