import { useState } from 'react'
import { navigate } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { OutfitFigure } from '../../components/OutfitFigure'
import { resolveLayers } from '../../domain/outfit'
import type { Outfit } from '../../domain/types'
import { describeOutfit } from '../dress/describeOutfit'
import { EditOutfitDialog } from './EditOutfitDialog'
import styles from './OutfitsView.module.css'

export function OutfitsView() {
  const { base, outfits: all, catalog, showOutfit } = useWardrobe()
  // Sind alle Teile gelöscht, gibt es nichts mehr zu zeigen
  const outfits = all.filter((o) => resolveLayers(o.layers, catalog).length > 0)
  const [editing, setEditing] = useState<Outfit | null>(null)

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
      <h1 className="visually-hidden">Outfits</h1>
      <ul className={styles.grid}>
        {outfits.map((outfit) => {
          const layers = resolveLayers(outfit.layers, catalog)
          return (
            <li key={outfit.id}>
              <button type="button" className={styles.card} aria-label={`${outfit.name} öffnen`} onClick={() => open(outfit)}>
                <span className={styles.image}>
                  <OutfitFigure baseImage={base.image} layers={layers} label={describeOutfit(layers)} />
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
