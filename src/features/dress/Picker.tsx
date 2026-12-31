import { useState } from 'react'
import { href, NEW_TARGET } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { ProductTile } from '../../components/ProductTile'
import { Segmented } from '../../components/Segmented'
import { CATEGORIES, type Category } from '../../domain/types'
import styles from './Picker.module.css'

/** Teile einer Kategorie an- und ausziehen, darüber Variante und Passform des getragenen Teils. */
export function Picker() {
  const { base, garments, layers, toggle, setVariant } = useWardrobe()
  const categories = CATEGORIES.filter((c) => garments.some((g) => g.category === c.id))
  const [chosen, setCategory] = useState<Category>('bottoms')
  const category = categories.some((c) => c.id === chosen) ? chosen : categories[0]?.id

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
          <span className={styles.hint}>{items.length > 0 ? 'Tippe auf ein Teil, um es anzuziehen.' : 'Füge dein erstes Teil hinzu.'}</span>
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
        {!base.isPlaceholder && (
          <li>
            <a className={styles.add} href={href({ view: 'editor', target: NEW_TARGET, step: 'foto' })}>Neues Teil</a>
          </li>
        )}
      </ul>

      {category && (
        <div className={styles.categories}>
          <Segmented label="Kategorie" options={categories} value={category} onChange={setCategory} />
        </div>
      )}
    </div>
  )
}
