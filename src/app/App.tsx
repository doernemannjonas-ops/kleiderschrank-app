import { AdjustView } from '../features/dress/AdjustView'
import { DressView } from '../features/dress/DressView'
import { OutfitsView } from '../features/outfits/OutfitsView'
import styles from './App.module.css'
import { href, useRoute } from './router'

export function App() {
  const route = useRoute()
  if (route.view === 'adjust') return <AdjustView key={route.garmentId} garmentId={route.garmentId} />

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <a className={styles.brand} href={href({ view: 'dress' })}>Kleiderschrank</a>
        <nav className={styles.nav} aria-label="Bereiche">
          <a href={href({ view: 'dress' })} aria-current={route.view === 'dress' ? 'page' : undefined}>Anziehen</a>
          <a href={href({ view: 'outfits' })} aria-current={route.view === 'outfits' ? 'page' : undefined}>Outfits</a>
        </nav>
      </header>
      {route.view === 'dress' ? <DressView /> : <OutfitsView />}
    </div>
  )
}
