import { AdjustView } from '../features/dress/AdjustView'
import { DressView } from '../features/dress/DressView'
import { OutfitsView } from '../features/outfits/OutfitsView'
import { EditorView } from '../features/photos/EditorView'
import { PhotosView } from '../features/photos/PhotosView'
import styles from './App.module.css'
import { href, useRoute } from './router'

export function App() {
  const route = useRoute()
  if (route.view === 'adjust') return <AdjustView key={route.garmentId} garmentId={route.garmentId} />
  if (route.view === 'editor') return <EditorView key={route.target} target={route.target} step={route.step} />

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <a className={styles.brand} href={href({ view: 'dress' })}>Kleiderschrank</a>
        <nav className={styles.nav} aria-label="Bereiche">
          <a href={href({ view: 'dress' })} aria-current={route.view === 'dress' ? 'page' : undefined}>Anziehen</a>
          <a href={href({ view: 'outfits' })} aria-current={route.view === 'outfits' ? 'page' : undefined}>Outfits</a>
          <a href={href({ view: 'photos' })} aria-current={route.view === 'photos' ? 'page' : undefined}>Fotos</a>
        </nav>
      </header>
      {route.view === 'dress' && <DressView />}
      {route.view === 'outfits' && <OutfitsView />}
      {route.view === 'photos' && <PhotosView />}
    </div>
  )
}
