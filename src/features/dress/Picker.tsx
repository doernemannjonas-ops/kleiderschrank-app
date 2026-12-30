import { useState } from 'react'
import { href } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { ProductTile } from '../../components/ProductTile'
import { Segmented } from '../../components/Segmented'
import { CATEGORIES, type Category } from '../../domain/types'
import styles from './Picker.module.css'

/** Teile einer Kategorie an- und ausziehen, darüber Variante und Passform des getragenen Teils. */
export function Picker() {
  const { garments, layers, toggle, setVariant } = useWardrobe()
  const categories = CATEGORIES.filter((c) => garments.some((g) => g.category === c.id))
  const [category, setCategory] = useState<Category>(categories[0]?.id ?? 'bottoms')

  const items = garments.filter((g) => g.category === category)
  const worn = items.find((g) => layers.some((l) => l.garmentId === g.id))
  const variantId = layers.find((l) => l.garmentId === worn?.id)?.variantId

  return (
    <div className={styles.picker}>
      <div className={styles.worn}>
        {worn && variantId ? (
          <>
            {worn.variants.length > 1 ? (
              <Segmented
                label={`Variante: ${worn.name}`}
                options={worn.variants}
                value={variantId}
                onChange={(id) => setVariant(worn.id, id)}
              />
            ) : (
              <span>{worn.name}</span>
            )}
            <a className={styles.adjust} href={href({ view: 'adjust', garmentId: worn.id })}>Anpassen</a>
          </>
        ) : (
          <span className={styles.hint}>Tippe auf ein Teil, um es anzuziehen.</span>
        )}
      </div>

      <ul className={styles.items}>
        {items.map((garment) => (
          <li key={garment.id}>
            <ProductTile
              image={garment.productImage}
              name={garment.name}
              selected={garment === worn}
              onClick={() => toggle(garment)}
            />
          </li>
        ))}
      </ul>

      <div className={styles.categories}>
        <Segmented label="Kategorie" options={categories} value={category} onChange={setCategory} />
      </div>
    </div>
  )
}
