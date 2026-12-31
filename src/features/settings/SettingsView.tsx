import { use, useState, type FormEvent, type ReactNode } from 'react'
import { isInstalled, useInstall } from '../../app/install'
import { describeError, useAction, useNotice } from '../../app/notices'
import { BASE_TARGET, href } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button, ButtonLink, FileButton } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { Picture } from '../../components/Picture'
import { downloadFile } from '../../components/share'
import { TextField } from '../../components/TextField'
import { AccountContext } from '../account/AccountContext'
import { changePassword, signOut } from '../account/useAccount'
import styles from './SettingsView.module.css'

export function SettingsView() {
  return (
    <main className={styles.view}>
      <h1>Einstellungen</h1>
      <BaseSection />
      <BackupSection />
      <InstallSection />
      <AccountSection />
    </main>
  )
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={styles.section} aria-label={title}>
    <h2>{title}</h2>
    {children}
  </section>
)

function BaseSection() {
  const { base } = useWardrobe()
  return (
    <Section title="Basisbild">
      <div className={styles.base}>
        <Picture image={base.image} alt={base.isPlaceholder ? 'Gezeichnete Figur' : 'Dein Basisbild'} />
        <div>
          {base.isPlaceholder ? (
            <>
              <p>Noch siehst du die gezeichnete Figur. Mit einem Foto von dir kombinierst du deine Kleidung an dir selbst.</p>
              <ButtonLink look="solid" href={href({ view: 'editor', target: BASE_TARGET, step: 'foto' })}>Basisbild wählen</ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink look="text" href={href({ view: 'editor', target: BASE_TARGET, step: 'ausschneiden' })}>Ausschnitt korrigieren</ButtonLink>
              <ButtonLink look="text" href={href({ view: 'editor', target: BASE_TARGET, step: 'foto' })}>Foto ersetzen</ButtonLink>
              <p>Die Bilder am Körper sind auf dieses Foto abgestimmt. Nach einem Wechsel musst du sie eventuell neu anpassen.</p>
            </>
          )}
        </div>
      </div>
    </Section>
  )
}

function BackupSection() {
  const { base, baseSetup, garments, outfits, store, addMissing } = useWardrobe()
  const notify = useNotice()
  const [progress, setProgress] = useState('')
  const show = (verb: string) => (done: number, total: number) => setProgress(`${verb} (${done} von ${total})`)

  const save = async () => {
    setProgress('Backup wird erstellt …')
    try {
      const { createBackup } = await import('../../data/backup')
      const blob = await createBackup(store, { base, baseSetup, garments, outfits }, show('Backup wird erstellt'))
      downloadFile(blob, `kleiderschrank-${new Date().toLocaleDateString('sv')}.zip`)
    } catch (error) {
      console.warn(error)
      notify(describeError(error))
    }
    setProgress('')
  }
  const restore = async (file: File) => {
    setProgress('Backup wird geöffnet …')
    const { openBackup } = await import('../../data/backup')
    const backup = await openBackup(file).catch(() => null)
    if (!backup) notify('Diese Datei ist kein Backup dieser App.')
    else
      try {
        await addMissing(backup, show('Wird eingespielt'))
        notify('Backup eingespielt.')
      } catch (error) {
        console.warn(error)
        notify('Das Einspielen wurde unterbrochen. Wähle die Datei noch einmal, dann geht es an derselben Stelle weiter.')
      }
    setProgress('')
  }

  return (
    <Section title="Backup">
      <p>Alle Angaben und Bilder als ZIP-Datei. Beim Einspielen kommt nur dazu, was fehlt. Nichts wird überschrieben.</p>
      <div className={styles.buttons}>
        <Button disabled={progress !== ''} onClick={() => void save()}>Backup herunterladen</Button>
        <FileButton look="text" accept=".zip,application/zip" disabled={progress !== ''} onFile={(f) => void restore(f)}>Backup einspielen</FileButton>
      </div>
      <p role="status" className={styles.status}>{progress}</p>
    </Section>
  )
}

function InstallSection() {
  const install = useInstall()
  if (isInstalled()) return null
  return (
    <Section title="Als App installieren">
      {install ? (
        <div className={styles.buttons}><Button onClick={install}>App installieren</Button></div>
      ) : (
        <p>Öffne diese Seite in Chrome, tippe oben rechts auf die drei Punkte und dann auf „Zum Startbildschirm hinzufügen“.</p>
      )}
    </Section>
  )
}

function AccountSection() {
  const account = use(AccountContext)!
  const [dialog, setDialog] = useState<'password' | 'signOut' | null>(null)
  return (
    <Section title="Konto">
      <p>{account.email}</p>
      <div className={styles.buttons}>
        <Button look="text" onClick={() => setDialog('password')}>Passwort ändern</Button>
        <Button look="text" onClick={() => setDialog('signOut')}>Abmelden</Button>
      </div>
      {dialog === 'password' && <PasswordDialog onClose={() => setDialog(null)} />}
      {dialog === 'signOut' && (
        <Dialog title="Abmelden?" onClose={() => setDialog(null)}>
          <div className={styles.form}>
            <p>Die Kopie deiner Bilder auf diesem Gerät wird gelöscht. In deinem Konto bleibt alles erhalten.</p>
            <Button look="solid" onClick={() => void signOut()}>Abmelden</Button>
          </div>
        </Dialog>
      )}
    </Section>
  )
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState('')
  const { busy, run } = useAction()
  const notify = useNotice()
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!(await run(() => changePassword(password)))) return
    notify('Passwort geändert.')
    onClose()
  }
  return (
    <Dialog title="Passwort ändern" onClose={onClose}>
      <form className={styles.form} onSubmit={(e) => void submit(e)}>
        <TextField label="Neues Passwort (mindestens 10 Zeichen)" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" look="solid" disabled={busy || password.length < 10}>Passwort ändern</Button>
      </form>
    </Dialog>
  )
}
