import { useLayoutEffect, useRef, useState } from 'react'
import { href } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button, ButtonLink } from '../../components/Button'
import { IconButton, IconLink } from '../../components/IconButton'
import { Segmented } from '../../components/Segmented'
import { countFilters, filterGarments, NO_FILTER, type GarmentFilter } from '../../domain/filter'
import { CATEGORIES } from '../../domain/types'
import { TransferBanner } from '../settings/TransferBanner'
import { FilterDialog } from './FilterDialog'
import { GarmentCard } from './GarmentCard'
import styles from './WardrobeView.module.css'

const ALL = { id: 'all', label: 'Alle' } as const

/** Bleibt beim Wechsel zur Detailseite und zurück erhalten, bis die App neu startet. */
const remembered = { filter: NO_FILTER, scroll: 0 }

export function WardrobeView() {
  const { garments } = useWardrobe()
  const [filter, setState] = useState(remembered.filter)
  const [isFiltering, setFiltering] = useState(false)
  const view = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    view.current!.scrollTop = remembered.scroll
  }, [])

  const setFilter = (change: Partial<GarmentFilter>) => {
    remembered.filter = { ...filter, ...change }
    setState(remembered.filter)
    view.current!.scrollTop = 0
  }

  const shown = filterGarments(garments, filter)
  const count = countFilters(filter)
  const categories = CATEGORIES.filter((c) => garments.some((g) => g.category === c.id))

  return (
    <main ref={view} className={styles.view} onScroll={(e) => (remembered.scroll = e.currentTarget.scrollTop)}>
      <h1 className="visually-hidden">Kleidung</h1>
      <TransferBanner />
      {garments.length === 0 ? (
        <section className={styles.empty}>
          <h2>Dein Kleiderschrank ist noch leer</h2>
          <p>Fotografiere dein erstes Teil, flach hingelegt oder am Bügel. Der Hintergrund verschwindet automatisch.</p>
          <ButtonLink look="solid" href={href({ view: 'form' })}>Teil hinzufügen</ButtonLink>
        </section>
      ) : (
        <>
          <div className={styles.tools}>
            <input
              type="search"
              aria-label="Suchen"
              placeholder="Suchen"
              value={filter.text}
              onChange={(e) => setFilter({ text: e.target.value })}
            />
            <IconButton icon="filter" label={count > 0 ? `Filter, ${count} aktiv` : 'Filter'} data-active={count > 0 || undefined} onClick={() => setFiltering(true)} />
            <IconLink icon="plus" label="Teil hinzufügen" href={href({ view: 'form' })} />
          </div>
          <div className={styles.categories}>
            <Segmented
              label="Kategorie"
              options={[ALL, ...categories]}
              value={filter.category ?? ALL.id}
              onChange={(id) => setFilter({ category: id === ALL.id ? null : id })}
            />
          </div>
          <p className={styles.count} role="status">{shown.length === 1 ? '1 Teil' : `${shown.length} Teile`}</p>
          {shown.length > 0 ? (
            <ul className={styles.grid}>
              {shown.map((garment) => <li key={garment.id}><GarmentCard garment={garment} /></li>)}
            </ul>
          ) : (
            <section className={styles.empty}>
              <h2>Nichts gefunden</h2>
              <Button onClick={() => setFilter(NO_FILTER)}>Suche und Filter zurücksetzen</Button>
            </section>
          )}
        </>
      )}
      {isFiltering && (
        <FilterDialog garments={garments} filter={filter} resultCount={shown.length} onChange={setFilter} onClose={() => setFiltering(false)} />
      )}
    </main>
  )
}
