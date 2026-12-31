import { useEffect, useState } from 'react'
import { useAction } from '../../app/notices'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import type { Collection } from '../../data/collection'
import { deviceCopy } from '../../data/deviceCopy'
import styles from './TransferBanner.module.css'

/** Bietet an, Fotos aus der Testphase ohne Konto zu übernehmen. Sonst nicht zu sehen. */
export function TransferBanner() {
  const { addMissing } = useWardrobe()
  const [found, setFound] = useState<Collection | null>(null)
  const [progress, setProgress] = useState('')
  const [discarding, setDiscarding] = useState(false)
  const { busy, run } = useAction()

  useEffect(() => {
    void deviceCopy.find().then(setFound, () => null)
  }, [])
  if (!found) return null

  const clear = async () => {
    await deviceCopy.remove()
    setFound(null)
  }
  const transfer = async () => {
    // Erst wenn alles im Konto ist, verschwindet die Kopie auf dem Gerät
    await run(async () => {
      await addMissing(found, (done, total) => setProgress(`Wird übernommen (${done} von ${total})`))
      await clear()
    })
    setProgress('')
  }

  const count = found.garments.length
  return (
    <aside className={styles.banner} aria-label="Fotos auf diesem Gerät">
      <p>
        Auf diesem Gerät liegen noch dein Basisbild{count > 0 && ` und ${count === 1 ? '1 Teil' : `${count} Teile`}`} aus der Testphase.
      </p>
      <Button look="solid" disabled={busy} onClick={() => void transfer()}>{progress || 'In dein Konto übernehmen'}</Button>
      <Button look="text" disabled={busy} onClick={() => setDiscarding(true)}>Nicht übernehmen</Button>
      {discarding && (
        <Dialog title="Fotos auf diesem Gerät löschen?" onClose={() => setDiscarding(false)}>
          <div className={styles.confirm}>
            <p>Basisbild und Teile aus der Testphase werden endgültig gelöscht, ohne ins Konto zu kommen.</p>
            <Button look="solid" onClick={() => void run(clear)}>Löschen</Button>
            <Button onClick={() => setDiscarding(false)}>Behalten</Button>
          </div>
        </Dialog>
      )}
    </aside>
  )
}
