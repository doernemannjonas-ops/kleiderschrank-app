import { useState, type FormEvent } from 'react'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { TextField } from '../../components/TextField'
import type { Outfit } from '../../domain/types'
import styles from './EditOutfitDialog.module.css'

export function EditOutfitDialog({ outfit, onClose }: { outfit: Outfit; onClose: () => void }) {
  const { renameOutfit, deleteOutfit } = useWardrobe()
  const [name, setName] = useState(outfit.name)
  const [confirming, setConfirming] = useState(false)

  const rename = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    await renameOutfit(outfit, name.trim())
    onClose()
  }
  const remove = async () => {
    await deleteOutfit(outfit.id)
    onClose()
  }

  return (
    <Dialog title={confirming ? 'Outfit löschen?' : 'Outfit bearbeiten'} onClose={onClose}>
      {confirming ? (
        <div className={styles.form}>
          <p>„{outfit.name}“ wird endgültig gelöscht. Die Kleidungsstücke bleiben erhalten.</p>
          <Button look="solid" onClick={() => void remove()}>Löschen</Button>
          <Button onClick={() => setConfirming(false)}>Behalten</Button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={(e) => void rename(e)}>
          <TextField label="Name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" look="solid" disabled={!name.trim()}>Name speichern</Button>
          <Button look="danger" className={styles.delete} onClick={() => setConfirming(true)}>Outfit löschen</Button>
        </form>
      )}
    </Dialog>
  )
}
