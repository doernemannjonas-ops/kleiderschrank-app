import { useState } from 'react'
import { href, pictureTarget } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button, ButtonLink } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import type { Garment } from '../../domain/types'
import styles from './GarmentDialog.module.css'
import { variantChoices } from './variants'

export function GarmentDialog({ garment, onClose }: { garment: Garment; onClose: () => void }) {
  const { deleteGarment, deleteVariant } = useWardrobe()
  const [confirming, setConfirming] = useState(false)
  const isComplete = variantChoices(garment.category).every((c) => garment.variants.some((v) => v.id === c.id))

  const remove = async () => {
    await deleteGarment(garment.id)
    onClose()
  }

  if (confirming)
    return (
      <Dialog title={`${garment.name} löschen?`} onClose={onClose}>
        <div className={styles.content}>
          <p>Das Teil und seine Fotos werden von diesem Gerät gelöscht. In gespeicherten Outfits fehlt es dann.</p>
          <Button look="solid" onClick={() => void remove()}>Löschen</Button>
          <Button onClick={() => setConfirming(false)}>Behalten</Button>
        </div>
      </Dialog>
    )

  return (
    <Dialog title={garment.name} onClose={onClose}>
      <div className={styles.content}>
        <ul>
          {garment.variants.map((variant) => (
            <li key={variant.id} className={styles.variant}>
              <img src={variant.image} alt="" />
              <span>{variant.label}</span>
              <ButtonLink look="text" href={href({ view: 'editor', target: pictureTarget(garment.id, variant.id), step: 'ausschneiden' })}>
                Korrigieren
              </ButtonLink>
              {garment.variants.length > 1 && (
                <Button look="danger" aria-label={`Variante ${variant.label} löschen`} onClick={() => void deleteVariant(garment.id, variant.id)}>
                  Löschen
                </Button>
              )}
            </li>
          ))}
        </ul>
        <ButtonLink href={href({ view: 'editor', target: pictureTarget(garment.id), step: 'foto' })}>
          {isComplete ? 'Foto ersetzen' : 'Variante hinzufügen'}
        </ButtonLink>
        <Button look="danger" className={styles.delete} onClick={() => setConfirming(true)}>Teil löschen</Button>
      </div>
    </Dialog>
  )
}
