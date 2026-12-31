import { useEffect, useState } from 'react'
import { deviceCache, deviceNotes } from '../../data/deviceCache'
import { supabase } from '../../data/supabase'

export interface Account {
  id: string
  email: string
}

const REMEMBERED = 'ich'
const SESSION = 'kleiderschrank.anmeldung'
/** Beim Abmelden lädt die Seite am Ende neu, bis dahin soll sich nichts mehr bewegen */
let isLeaving = false

/** Löscht die Kopie der eigenen Daten von diesem Gerät. */
async function forgetDevice() {
  deviceNotes.clear()
  await deviceCache.drop().catch(() => null)
}

/**
 * Wer angemeldet ist: undefined = noch unklar, null = niemand. Startet mit dem zuletzt
 * angemeldeten Konto, damit die App auch ohne Netz sofort da ist.
 */
export function useAccount(): Account | null | undefined {
  const [account, setAccount] = useState(() => deviceNotes.read<Account>(REMEMBERED) ?? undefined)
  const [isKnown, setKnown] = useState(false)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (isLeaving) return
      setKnown(true)
      if (session) {
        const next = { id: session.user.id, email: session.user.email ?? '' }
        deviceNotes.write(REMEMBERED, next)
        setAccount((current) => (current?.id === next.id ? current : next))
      } else if (event === 'SIGNED_OUT' || !localStorage.getItem(SESSION)) {
        // Ohne Netz fehlt nur die Bestätigung, die gespeicherte Anmeldung bleibt dann bestehen
        void forgetDevice()
        setAccount(undefined)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return account ?? (isKnown ? null : undefined)
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

/** Meldet dieses Gerät ab, auch ohne Netz, und beginnt danach von vorn. */
export async function signOut() {
  isLeaving = true
  await supabase.auth.signOut({ scope: 'local' }).catch(() => null)
  localStorage.removeItem(SESSION)
  await forgetDevice()
  window.location.replace(import.meta.env.BASE_URL)
}

export async function changePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}
