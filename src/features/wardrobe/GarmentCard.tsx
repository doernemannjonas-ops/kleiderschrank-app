import { href } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { FavoriteButton } from '../../components/FavoriteButton'
import { Picture } from '../../components/Picture'
import { colorLabel } from '../../domain/colors'
import type { Garment } from '../../domain/types'
import styles from './GarmentCard.module.css'

/** Karte im Raster wie in einem Shop: großes Bild, darunter Name und wenige Angaben. */
export function GarmentCard({ garment }: { garment: Garment }) {
  const { toggleFavorite } = useWardrobe()
  const facts = [garment.brand, colorLabel(garment.color), garment.size && `Größe ${garment.size}`].filter(Boolean)
  return (
    <article className={styles.card}>
      <a href={href({ view: 'garment', garmentId: garment.id })}>
        <span className={styles.image}>
          {garment.productImage ? <Picture image={garment.productImage} /> : <span>Noch kein Bild</span>}
        </span>
        <h2>{garment.name}</h2>
        {facts.length > 0 && <p>{facts.join(' · ')}</p>}
      </a>
      <FavoriteButton name={garment.name} isFavorite={garment.favorite} onToggle={() => toggleFavorite(garment)} />
    </article>
  )
}
