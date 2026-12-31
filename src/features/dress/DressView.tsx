import { useEffect, useState } from 'react'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { OutfitFigure } from '../../components/OutfitFigure'
import { usePictures } from '../../components/Picture'
import { IDEAL_BODY } from '../../cutout/placement'
import { isWearable, resolveLayers } from '../../domain/outfit'
import type { Category } from '../../domain/types'
import { describeOutfit } from './describeOutfit'
import styles from './DressView.module.css'
import { LayerList } from './LayerList'
import { Picker } from './Picker'
import { SaveDialog } from './SaveDialog'
import { useMediaQuery } from './useMediaQuery'
import { useSwipe } from './useSwipe'

/** Was man an dieser Höhe am Körper trägt: 0 = Scheitel, 1 = Sohle. Eine offene Auswahl oben bleibt. */
function categoryAt(level: number, chosen: Category): Category {
  if (level > 0.9) return 'shoes'
  if (level > 0.5) return 'bottoms'
  return chosen === 'jackets' || chosen === 'accessories' ? chosen : 'tops'
}

export function DressView() {
  const { base, baseSetup, garments, catalog, layers, openOutfit, isChanged, startNew, shuffle, cycle } = useWardrobe()
  const pictures = usePictures()
  const [category, setCategory] = useState<Category>('bottoms')
  const [dialog, setDialog] = useState<'layers' | 'save' | null>(null)
  const isWide = useMediaQuery('(min-width: 900px)')
  const resolved = resolveLayers(layers, catalog)

  // Alle Ebenen vorab laden, damit jeder Wechsel sofort sichtbar ist
  useEffect(() => {
    for (const variant of garments.flatMap((g) => g.variants))
      pictures.load(variant.image).then((url) => (new Image().src = url), () => null)
  }, [garments, pictures])

  const swipe = useSwipe((step, height) => {
    // Die Figur füllt die Höhe der Bühne, body ist ihre Lage darin
    const { top, bottom } = baseSetup?.body ?? IDEAL_BODY
    const target = categoryAt((height - top) / (bottom - top), category)
    setCategory(target)
    cycle(target, step)
  })

  return (
    <main className={styles.view}>
      <h1 className="visually-hidden">Anziehen</h1>
      <section className={styles.stage} aria-label="Anziehpuppe" {...swipe}>
        <OutfitFigure baseImage={base.image} layers={resolved} label={describeOutfit(resolved)} />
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
        <Button look="text" className={styles.shuffle} disabled={!garments.some(isWearable)} onClick={shuffle}>Zufall</Button>
        <Button look="text" className={styles.clear} disabled={resolved.length === 0 && !openOutfit} onClick={startNew}>
          Leeren
        </Button>
      </section>

      <div className={styles.panel}>
        <Picker category={category} onCategory={setCategory} />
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
