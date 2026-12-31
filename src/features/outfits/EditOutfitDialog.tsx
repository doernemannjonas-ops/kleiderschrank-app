import { useState, type FormEvent } from 'react'
import { useAction } from '../../app/notices'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { TextField } from '../../components/TextField'
import type { Outfit } from '../../domain/types'
import { ShareButton } from '../dress/ShareButton'
import styles from './EditOutfitDialog.module.css'

export function EditOutfitDialog({ outfit, onClose }: { outfit: Outfit; onClose: () => void }) {
  const { renameOutfit, deleteOutfit } = useWardrobe()
  const { busy, run } = useAction()
  const [name, setName] = useState(outfit.name)
  const [confirming, setConfirming] = useState(false)

  const rename = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    if (await run(() => renameOutfit(outfit, name.trim()))) onClose()
  }
  const remove = async () => {
    if (await run(() => deleteOutfit(outfit.id))) onClose()
  }

  return (
    <Dialog title={confirming ? 'Outfit löschen?' : 'Outfit bearbeiten'} onClose={onClose}>
      {confirming ? (
        <div className={styles.form}>
          <p>„{outfit.name}“ wird endgültig gelöscht. Die Kleidungsstücke bleiben erhalten.</p>
          <Button look="solid" disabled={busy} onClick={() => void remove()}>Löschen</Button>
          <Button onClick={() => setConfirming(false)}>Behalten</Button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={(e) => void rename(e)}>
          <TextField label="Name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" look="solid" disabled={!name.trim() || busy}>Name speichern</Button>
          <ShareButton name={name} layers={outfit.layers} />
          <Button look="danger" className={styles.delete} onClick={() => setConfirming(true)}>Outfit löschen</Button>
        </form>
      )}
    </Dialog>
  )
}
