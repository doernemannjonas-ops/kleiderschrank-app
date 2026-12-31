import type { ImageRef } from '../domain/types'
import { Picture } from './Picture'
import styles from './ProductTile.module.css'

interface Props {
  image: ImageRef | null
  name: string
  selected?: boolean
  onClick: () => void
}

/** Kleines Produktbild auf einheitlichem Hintergrund zum An- und Ausziehen. */
export function ProductTile({ image, name, selected = false, onClick }: Props) {
  return (
    <button type="button" className={styles.tile} aria-pressed={selected} onClick={onClick}>
      <Picture image={image} />
      <span>{name}</span>
    </button>
  )
}
