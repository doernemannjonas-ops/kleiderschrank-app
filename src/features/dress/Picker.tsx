import { BASE_TARGET, href, NEW_TARGET, pictureTarget } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Picture } from '../../components/Picture'
import { ProductTile } from '../../components/ProductTile'
import { Segmented } from '../../components/Segmented'
import { isWearable } from '../../domain/outfit'
import { CATEGORIES, type Category } from '../../domain/types'
import styles from './Picker.module.css'

interface Props {
  category: Category
  onCategory: (category: Category) => void
}

/** Teile einer Kategorie an- und ausziehen, darüber Variante und Passform des getragenen Teils. */
export function Picker({ category: chosen, onCategory }: Props) {
  const { base, garments, layers, toggle, setVariant } = useWardrobe()
  const hasPictures = garments.some(isWearable)
  const categories = CATEGORIES.filter((c) => garments.some((g) => g.category === c.id))
  const category = categories.some((c) => c.id === chosen) ? chosen : categories[0]?.id

  const items = garments.filter((g) => g.category === category)
  const worn = items.find((g) => layers.some((l) => l.garmentId === g.id))
  const variantId = layers.find((l) => l.garmentId === worn?.id)?.variantId

  const hint = base.isPlaceholder
    ? 'Wähle zuerst dein Basisbild.'
    : hasPictures
      ? 'Tippe auf ein Teil oder wische über die Figur.'
      : 'Füge ein Teil hinzu, das du auf einem Foto trägst.'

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
          <span className={styles.hint}>{hint}</span>
        )}
      </div>

      <ul className={styles.items}>
        {items.map((garment) => (
          <li key={garment.id}>
            {isWearable(garment) ? (
              <ProductTile
                image={garment.productImage}
                name={garment.name}
                selected={garment === worn}
                onClick={() => toggle(garment)}
              />
            ) : (
              <a className={styles.missing} href={href({ view: 'editor', target: pictureTarget(garment.id), step: 'foto' })}>
                <Picture image={garment.productImage} />
                <span>{garment.name}: Bild am Körper fehlt</span>
              </a>
            )}
          </li>
        ))}
        <li>
          {base.isPlaceholder ? (
            <a className={styles.add} href={href({ view: 'editor', target: BASE_TARGET, step: 'foto' })}>Basisbild wählen</a>
          ) : (
            <a className={styles.add} href={href({ view: 'editor', target: NEW_TARGET, step: 'foto' })}>Neues Teil</a>
          )}
        </li>
      </ul>

      {category && (
        <div className={styles.categories}>
          <Segmented label="Kategorie" options={categories} value={category} onChange={onCategory} />
        </div>
      )}
    </div>
  )
}
