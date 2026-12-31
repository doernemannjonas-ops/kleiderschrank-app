import { useState } from 'react'
import { navigate } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { OutfitFigure } from '../../components/OutfitFigure'
import { Segmented } from '../../components/Segmented'
import { resolveLayers } from '../../domain/outfit'
import type { Outfit } from '../../domain/types'
import { describeOutfit } from '../dress/describeOutfit'
import { EditOutfitDialog } from './EditOutfitDialog'
import styles from './OutfitsView.module.css'

// Nur für den Puppentest: Bildformat der Karten im direkten Vergleich
const RATIOS = [
  { id: '2 / 3', label: '2:3' },
  { id: '4 / 5', label: '4:5' },
]

export function OutfitsView() {
  const { base, outfits: all, catalog, fits, showOutfit } = useWardrobe()
  // Ohne ein einziges vorhandenes Teil gibt es nichts zu zeigen, etwa Platzhalter-Outfits nach dem eigenen Basisbild
  const outfits = all.filter((o) => resolveLayers(o.layers, catalog).length > 0)
  const [editing, setEditing] = useState<Outfit | null>(null)
  const [ratio, setRatio] = useState(RATIOS[0]!.id)

  const open = (outfit: Outfit) => {
    showOutfit(outfit)
    navigate({ view: 'dress' })
  }

  if (outfits.length === 0) {
    return (
      <main className={styles.empty}>
        <h1>Noch keine Outfits</h1>
        <p>Stelle etwas zusammen und tippe auf „Speichern“.</p>
        <Button look="solid" onClick={() => navigate({ view: 'dress' })}>Outfit zusammenstellen</Button>
      </main>
    )
  }

  return (
    <main className={styles.view}>
      <header className={styles.header}>
        <h1>Outfits</h1>
        <Segmented label="Bildformat vergleichen" options={RATIOS} value={ratio} onChange={setRatio} />
      </header>
      <ul className={styles.grid}>
        {outfits.map((outfit) => {
          const layers = resolveLayers(outfit.layers, catalog)
          return (
            <li key={outfit.id}>
              <button type="button" className={styles.card} aria-label={`${outfit.name} öffnen`} onClick={() => open(outfit)}>
                <span className={styles.image} style={{ aspectRatio: ratio }}>
                  <OutfitFigure baseImage={base.image} layers={layers} fits={fits} label={describeOutfit(layers)} />
                </span>
              </button>
              <div className={styles.caption}>
                <div>
                  <strong>{outfit.name}</strong>
                  <span>{describeOutfit(layers)}</span>
                </div>
                <Button look="text" aria-label={`${outfit.name} bearbeiten`} onClick={() => setEditing(outfit)}>
                  Bearbeiten
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
      {editing && <EditOutfitDialog outfit={editing} onClose={() => setEditing(null)} />}
    </main>
  )
}
