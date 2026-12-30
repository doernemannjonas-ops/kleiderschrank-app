import { useEffect, useState } from 'react'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { OutfitFigure } from '../../components/OutfitFigure'
import { BASE_IMAGE } from '../../data/placeholders'
import { resolveLayers } from '../../domain/outfit'
import { describeOutfit } from './describeOutfit'
import styles from './DressView.module.css'
import { LayerList } from './LayerList'
import { Picker } from './Picker'
import { SaveDialog } from './SaveDialog'
import { useMediaQuery } from './useMediaQuery'

export function DressView() {
  const { garments, catalog, layers, fits, openOutfit, isChanged, startNew } = useWardrobe()
  const [dialog, setDialog] = useState<'layers' | 'save' | null>(null)
  const isWide = useMediaQuery('(min-width: 900px)')
  const resolved = resolveLayers(layers, catalog)

  // Alle Ebenen vorab laden, damit jeder Wechsel sofort sichtbar ist
  useEffect(() => {
    for (const variant of garments.flatMap((g) => g.variants)) new Image().src = variant.image
  }, [garments])

  return (
    <main className={styles.view}>
      <h1 className="visually-hidden">Anziehen</h1>
      <section className={styles.stage} aria-label="Anziehpuppe">
        <OutfitFigure baseImage={BASE_IMAGE} layers={resolved} fits={fits} label={describeOutfit(resolved)} />
        <p className={styles.title} role="status">
          {openOutfit ? openOutfit.name : 'Neues Outfit'}
          {isChanged && <span>Geändert</span>}
        </p>
        <Button look="text" className={styles.save} disabled={resolved.length === 0} onClick={() => setDialog('save')}>
          Speichern
        </Button>
        {!isWide && (
          <Button look="text" className={styles.layers} disabled={resolved.length === 0} onClick={() => setDialog('layers')}>
            Ebenen
          </Button>
        )}
        <Button look="text" className={styles.clear} disabled={resolved.length === 0 && !openOutfit} onClick={startNew}>
          Leeren
        </Button>
      </section>

      <div className={styles.panel}>
        <Picker />
        {isWide && resolved.length > 0 && (
          <section className={styles.inlineLayers}>
            <h2>Ebenen</h2>
            <LayerList />
          </section>
        )}
      </div>

      {dialog === 'layers' && (
        <Dialog title="Ebenen" onClose={() => setDialog(null)}>
          <LayerList />
        </Dialog>
      )}
      {dialog === 'save' && <SaveDialog onClose={() => setDialog(null)} />}
    </main>
  )
}
