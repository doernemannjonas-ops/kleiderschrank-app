import styles from './ProductTile.module.css'

interface Props {
  image: string
  name: string
  selected?: boolean
  onClick: () => void
}

/** Produktbild auf einheitlichem Hintergrund mit Namen darunter. */
export function ProductTile({ image, name, selected = false, onClick }: Props) {
  return (
    <button type="button" className={styles.tile} aria-pressed={selected} onClick={onClick}>
      <img src={image} alt="" draggable={false} />
      <span>{name}</span>
    </button>
  )
}
