import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import styles from './notices.module.css'

const VISIBLE_MS = 6000

const Context = createContext<(text: string) => void>(() => {})

/** Kurze Meldung am unteren Rand, auch über offenen Dialogen. */
export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ text: string } | null>(null)
  const element = useRef<HTMLParagraphElement>(null)
  const show = useCallback((text: string) => setNotice({ text }), [])

  useEffect(() => {
    if (!notice) return
    const popover = element.current
    popover?.hidePopover()
    popover?.showPopover()
    const timer = setTimeout(() => setNotice(null), VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [notice])

  return (
    <Context value={show}>
      {children}
      {notice && <p ref={element} popover="manual" role="alert" className={styles.notice}>{notice.text}</p>}
    </Context>
  )
}

export const useNotice = () => use(Context)

const CONNECTION = /fetch|network|load failed|timeout/i

export function describeError(error: unknown): string {
  const { message = '', name = '', code = '' } = (error ?? {}) as { message?: string; name?: string; code?: string }
  if (!navigator.onLine || name === 'AuthRetryableFetchError' || CONNECTION.test(message))
    return 'Keine Verbindung. Es wurde nichts gespeichert.'
  if (code === 'PGRST301' || code === 'PGRST303' || code === '42501' || /jwt|row-level security/i.test(message))
    return 'Du bist nicht mehr angemeldet. Melde dich unter „Einstellungen“ ab und neu an.'
  if (name === 'QuotaExceededError') return 'Der Speicher dieses Geräts ist voll.'
  return 'Das hat nicht geklappt. Versuche es gleich noch einmal.'
}

/** Führt eine Änderung aus, meldet Fehler und sagt, ob es geklappt hat. */
export function useAction() {
  const notify = useNotice()
  const [busy, setBusy] = useState(false)
  const run = async (action: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true)
    try {
      await action()
      return true
    } catch (error) {
      console.warn(error)
      notify(describeError(error))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}
