import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { IconButton } from '../../components/IconButton'
import { Picture } from '../../components/Picture'
import { defaultOrder, resolveLayers, sameLayers } from '../../domain/outfit'
import styles from './LayerList.module.css'

/** Oberste Ebene zuerst, so wie sie auf der Figur liegen. */
export function LayerList() {
  const { layers, catalog, moveLayer, resetOrder } = useWardrobe()
  const topFirst = resolveLayers(layers, catalog).toReversed()

  return (
    <>
      <ol className={styles.list}>
        {topFirst.map(({ garment, variant }, index) => (
          <li key={garment.id}>
            <Picture image={garment.productImage} />
            <span>
              {garment.name}
              {garment.variants.length > 1 && <small>{variant.label}</small>}
            </span>
            <IconButton icon="up" label={`${garment.name} nach oben`} disabled={index === 0} onClick={() => moveLayer(garment.id, 1)} />
            <IconButton icon="down" label={`${garment.name} nach unten`} disabled={index === topFirst.length - 1} onClick={() => moveLayer(garment.id, -1)} />
          </li>
        ))}
        <li className={styles.base}>Basisbild</li>
      </ol>
      <Button look="text" disabled={sameLayers(layers, defaultOrder(layers, catalog))} onClick={resetOrder}>
        Standard-Reihenfolge
      </Button>
    </>
  )
}
