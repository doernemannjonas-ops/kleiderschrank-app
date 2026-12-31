import { useEffect, useState } from 'react'
import { useAction } from '../../app/notices'
import { goBack, href, navigate, pictureTarget, redirect } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button, ButtonLink } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { FavoriteButton } from '../../components/FavoriteButton'
import { IconButton } from '../../components/IconButton'
import { OutfitFigure } from '../../components/OutfitFigure'
import { resolveLayers } from '../../domain/outfit'
import type { Garment, Variant } from '../../domain/types'
import { variantChoices } from '../photos/variants'
import { Gallery } from './Gallery'
import { GarmentFacts } from './GarmentFacts'
import styles from './GarmentView.module.css'

/** Alles zu einem Teil, wie eine Produktseite. */
export function GarmentView({ garmentId }: { garmentId: string }) {
  const garment = useWardrobe().catalog.get(garmentId)
  useEffect(() => {
    if (!garment) redirect({ view: 'wardrobe' })
  }, [garment])
  return garment ? <Details garment={garment} /> : null
}

function Details({ garment }: { garment: Garment }) {
  const { base, outfits, catalog, wear, toggleFavorite, deleteGarment, deleteVariant, showOutfit } = useWardrobe()
  const { busy, run } = useAction()
  const [deleting, setDeleting] = useState<'garment' | Variant | null>(null)
  const [standard] = garment.variants
  const isComplete = variantChoices(garment.category).every((c) => garment.variants.some((v) => v.id === c.id))
  const usedIn = outfits.filter((o) => o.layers.some((l) => l.garmentId === garment.id))
  const addPicture = base.isPlaceholder
    ? href({ view: 'settings' })
    : href({ view: 'editor', target: pictureTarget(garment.id), step: 'foto' })

  const putOn = () => {
    wear(garment, standard!.id)
    navigate({ view: 'dress' })
  }
  const remove = async () => {
    const done = await run(() => (deleting === 'garment' ? deleteGarment(garment.id) : deleteVariant(garment.id, (deleting as Variant).id)))
    if (!done) return
    if (deleting === 'garment') goBack()
    else setDeleting(null)
  }

  return (
    <main className={styles.view}>
      <div className={styles.gallery}>
        <Gallery garment={garment} />
        <IconButton icon="left" label="Zurück" className={styles.back} onClick={goBack} />
      </div>

      <div className={styles.info}>
        <header className={styles.header}>
          <div>
            {garment.brand && <p>{garment.brand}</p>}
            <h1>{garment.name}</h1>
          </div>
          <FavoriteButton name={garment.name} isFavorite={garment.favorite} onToggle={() => toggleFavorite(garment)} />
        </header>

        <div className={styles.actions}>
          {standard ? (
            <Button look="solid" onClick={putOn}>Anziehen</Button>
          ) : (
            <ButtonLink look="solid" href={addPicture}>{base.isPlaceholder ? 'Zuerst dein Basisbild wählen' : 'Bild am Körper hinzufügen'}</ButtonLink>
          )}
          <ButtonLink href={href({ view: 'form', garmentId: garment.id })}>Bearbeiten</ButtonLink>
        </div>
        {!standard && <p className={styles.hint}>Damit du das Teil in der Outfit-Ansicht anziehen kannst, braucht es ein Bild, auf dem du es trägst.</p>}

        <GarmentFacts garment={garment} />

        {standard && (
          <section>
            <h2>Bilder am Körper</h2>
            <ul>
              {garment.variants.map((variant) => (
                <li key={variant.id} className={styles.variant}>
                  <span>{variant.label}</span>
                  <ButtonLink look="text" aria-label={`${variant.label} korrigieren`} href={href({ view: 'editor', target: pictureTarget(garment.id, variant.id), step: 'ausschneiden' })}>
                    Korrigieren
                  </ButtonLink>
                  <Button look="danger" aria-label={`${variant.label} löschen`} onClick={() => setDeleting(variant)}>Löschen</Button>
                </li>
              ))}
            </ul>
            <ButtonLink look="text" href={addPicture}>{isComplete ? 'Bild ersetzen' : 'Weitere Variante hinzufügen'}</ButtonLink>
          </section>
        )}

        {usedIn.length > 0 && (
          <section>
            <h2>In Outfits</h2>
            <ul className={styles.outfits}>
              {usedIn.map((outfit) => (
                <li key={outfit.id}>
                  <a href={href({ view: 'dress' })} onClick={() => showOutfit(outfit)}>
                    <OutfitFigure baseImage={base.image} layers={resolveLayers(outfit.layers, catalog)} label="" />
                    {outfit.name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Button look="danger" className={styles.delete} onClick={() => setDeleting('garment')}>Teil löschen</Button>
      </div>

      {deleting && (
        <Dialog title={deleting === 'garment' ? `${garment.name} löschen?` : `„${deleting.label}“ löschen?`} onClose={() => setDeleting(null)}>
          <div className={styles.confirm}>
            <p>
              {deleting === 'garment'
                ? 'Das Teil und alle seine Bilder werden endgültig gelöscht. In gespeicherten Outfits fehlt es dann.'
                : 'Dieses Bild am Körper wird endgültig gelöscht. Das Teil selbst bleibt erhalten.'}
            </p>
            <Button look="solid" disabled={busy} onClick={() => void remove()}>Löschen</Button>
            <Button onClick={() => setDeleting(null)}>Behalten</Button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
