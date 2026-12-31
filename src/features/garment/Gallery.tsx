import { useState } from 'react'
import { useWardrobe } from '../../app/WardrobeProvider'
import { OutfitFigure } from '../../components/OutfitFigure'
import { Picture } from '../../components/Picture'
import type { Garment } from '../../domain/types'
import styles from './Gallery.module.css'

/** Alle Bilder eines Teils zum Durchwischen: Produktbild, am Körper, Etikett. */
export function Gallery({ garment }: { garment: Garment }) {
  const { base } = useWardrobe()
  const [index, setIndex] = useState(0)
  const slides = [
    { key: 'product', content: garment.productImage ? <Picture image={garment.productImage} alt={garment.name} /> : <p>Noch kein Bild</p> },
    ...garment.variants.map((variant) => ({
      key: variant.id,
      content: <OutfitFigure baseImage={base.image} layers={[{ garment, variant: { ...variant, image: variant.plainImage } }]} label={`${garment.name}, ${variant.label}`} />,
    })),
    ...(garment.labelImage ? [{ key: 'label', content: <Picture image={garment.labelImage} alt="Etikett" /> }] : []),
  ]

  return (
    <div className={styles.gallery}>
      <ul
        className={styles.slides}
        tabIndex={slides.length > 1 ? 0 : undefined}
        aria-label="Bilder"
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {slides.map(({ key, content }) => <li key={key}>{content}</li>)}
      </ul>
      {slides.length > 1 && <p className={styles.position} aria-hidden="true">{index + 1} / {slides.length}</p>}
    </div>
  )
}
