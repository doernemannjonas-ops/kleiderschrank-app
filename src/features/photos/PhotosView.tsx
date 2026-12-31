import { useState } from 'react'
import { BASE_TARGET, href, NEW_TARGET } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button, ButtonLink } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { ProductTile } from '../../components/ProductTile'
import { GarmentDialog } from './GarmentDialog'
import styles from './PhotosView.module.css'

export function PhotosView() {
  const { base, garments, deletePictures } = useWardrobe()
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const open = garments.find((g) => g.id === openId)

  const removeAll = async () => {
    await deletePictures()
    setConfirming(false)
  }

  return (
    <main className={styles.view}>
      <h1 className="visually-hidden">Fotos</h1>
      <section className={styles.base}>
        <img src={base.image} alt={base.isPlaceholder ? 'Gezeichnete Figur' : 'Dein Basisbild'} />
        <div>
          <h2>Basisbild</h2>
          {base.isPlaceholder ? (
            <>
              <p>Noch siehst du die gezeichnete Figur. Beginne mit einem Foto von dir, danach fügst du deine Kleidung hinzu.</p>
              <ButtonLink look="solid" href={href({ view: 'editor', target: BASE_TARGET, step: 'foto' })}>Basisbild wählen</ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink look="text" href={href({ view: 'editor', target: BASE_TARGET, step: 'ausschneiden' })}>Ausschnitt korrigieren</ButtonLink>
              <ButtonLink look="text" href={href({ view: 'editor', target: BASE_TARGET, step: 'foto' })}>Foto ersetzen</ButtonLink>
            </>
          )}
        </div>
      </section>

      {!base.isPlaceholder && (
        <section>
          <header className={styles.header}>
            <h2>Teile</h2>
            <ButtonLink look="text" href={href({ view: 'editor', target: NEW_TARGET, step: 'foto' })}>Teil hinzufügen</ButtonLink>
          </header>
          {garments.length > 0 ? (
            <ul className={styles.grid}>
              {garments.map((garment) => (
                <li key={garment.id}>
                  <ProductTile image={garment.productImage} name={garment.name} onClick={() => setOpenId(garment.id)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.hint}>Noch keine Teile.</p>
          )}
        </section>
      )}

      <footer className={styles.footer}>
        <p className={styles.hint}>
          Deine Fotos liegen nur in diesem Browser auf diesem Gerät. Sie werden nirgends hochgeladen und gehen verloren,
          wenn du die Browserdaten löschst.
        </p>
        {!base.isPlaceholder && <Button look="danger" onClick={() => setConfirming(true)}>Alle Fotos löschen</Button>}
      </footer>

      {open && <GarmentDialog garment={open} onClose={() => setOpenId(null)} />}
      {confirming && (
        <Dialog title="Alle Fotos löschen?" onClose={() => setConfirming(false)}>
          <div className={styles.confirm}>
            <p>Basisbild und alle Teile werden von diesem Gerät gelöscht. Danach siehst du wieder die gezeichnete Figur.</p>
            <Button look="solid" onClick={() => void removeAll()}>Löschen</Button>
            <Button onClick={() => setConfirming(false)}>Behalten</Button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
