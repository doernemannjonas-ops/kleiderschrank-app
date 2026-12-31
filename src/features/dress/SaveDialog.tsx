import { useState, type FormEvent } from 'react'
import { useAction } from '../../app/notices'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { TextField } from '../../components/TextField'
import { ShareButton } from './ShareButton'
import styles from './SaveDialog.module.css'

export function SaveDialog({ onClose }: { onClose: () => void }) {
  const { outfits, openOutfit, layers, saveOutfit } = useWardrobe()
  const { busy, run } = useAction()
  const [name, setName] = useState(openOutfit?.name ?? `Outfit ${outfits.length + 1}`)
  const trimmed = name.trim()

  const save = async (id?: string) => {
    if (!trimmed) return
    if (await run(() => saveOutfit(trimmed, id))) onClose()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void save(openOutfit?.id)
  }

  return (
    <Dialog title="Outfit speichern" onClose={onClose}>
      <form className={styles.form} onSubmit={submit}>
        <TextField label="Name" value={name} maxLength={60} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" look="solid" disabled={!trimmed || busy}>
          {openOutfit ? 'Änderungen speichern' : 'Speichern'}
        </Button>
        {openOutfit && (
          <Button disabled={!trimmed || busy} onClick={() => void save()}>Als neues Outfit speichern</Button>
        )}
        <ShareButton name={name} layers={layers} />
      </form>
    </Dialog>
  )
}
