import { IconLink } from '../components/IconButton'
import { AdjustView } from '../features/dress/AdjustView'
import { DressView } from '../features/dress/DressView'
import { GarmentForm } from '../features/garment/GarmentForm'
import { GarmentView } from '../features/garment/GarmentView'
import { OutfitsView } from '../features/outfits/OutfitsView'
import { EditorView } from '../features/photos/EditorView'
import { SettingsView } from '../features/settings/SettingsView'
import { WardrobeView } from '../features/wardrobe/WardrobeView'
import styles from './App.module.css'
import { href, useRoute, type Route } from './router'

const AREAS: { route: Route; label: string }[] = [
  { route: { view: 'wardrobe' }, label: 'Kleidung' },
  { route: { view: 'dress' }, label: 'Anziehen' },
  { route: { view: 'outfits' }, label: 'Outfits' },
]

export function App() {
  const route = useRoute()
  if (route.view === 'adjust') return <AdjustView key={route.garmentId} garmentId={route.garmentId} />
  if (route.view === 'editor') return <EditorView key={route.target} target={route.target} step={route.step} />
  if (route.view === 'form')
    return <GarmentForm key={route.garmentId} garmentId={route.garmentId} isCutting={route.isCutting ?? false} />

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <a className={styles.brand} href={href({ view: 'wardrobe' })}>Kleiderschrank</a>
        <nav className={styles.nav} aria-label="Bereiche">
          {AREAS.map((area) => (
            <a key={area.label} href={href(area.route)} aria-current={route.view === area.route.view ? 'page' : undefined}>
              {area.label}
            </a>
          ))}
          <IconLink icon="settings" label="Einstellungen" href={href({ view: 'settings' })} aria-current={route.view === 'settings' ? 'page' : undefined} />
        </nav>
      </header>
      {route.view === 'wardrobe' && <WardrobeView />}
      {route.view === 'garment' && <GarmentView key={route.garmentId} garmentId={route.garmentId} />}
      {route.view === 'dress' && <DressView />}
      {route.view === 'outfits' && <OutfitsView />}
      {route.view === 'settings' && <SettingsView />}
    </div>
  )
}
