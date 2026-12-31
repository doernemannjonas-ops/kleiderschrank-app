import { useMemo } from 'react'
import { Button } from '../components/Button'
import { CloudStore } from '../data/cloudStore'
import { Pictures } from '../data/pictures'
import { supabase } from '../data/supabase'
import { LoginView } from '../features/account/LoginView'
import { useAccount, type Account } from '../features/account/useAccount'
import { AccountContext } from '../features/account/AccountContext'
import { App } from './App'
import styles from './Root.module.css'
import { WardrobeProvider } from './WardrobeProvider'

/** Ohne Anmeldung gibt es nur die Anmeldeseite, sonst nichts. */
export function Root() {
  const account = useAccount()
  if (account === undefined) return <Waiting />
  if (account === null) return <LoginView />
  return <SignedIn key={account.id} account={account} />
}

function SignedIn({ account }: { account: Account }) {
  const { store, pictures } = useMemo(() => {
    const pictures = new Pictures(supabase)
    return { pictures, store: new CloudStore(supabase, account.id, pictures) }
  }, [account.id])
  return (
    <AccountContext value={account}>
      <WardrobeProvider store={store} pictures={pictures} fallback={(retry) => <Waiting retry={retry} />}>
        <App />
      </WardrobeProvider>
    </AccountContext>
  )
}

function Waiting({ retry = null }: { retry?: (() => void) | null }) {
  return (
    <main className={styles.waiting}>
      {retry ? (
        <>
          <p>Dein Kleiderschrank ist gerade nicht erreichbar.</p>
          <Button onClick={retry}>Erneut versuchen</Button>
        </>
      ) : (
        <p role="status">Wird geladen …</p>
      )}
    </main>
  )
}
