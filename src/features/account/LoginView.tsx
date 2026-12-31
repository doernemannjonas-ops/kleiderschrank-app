import { useState, type FormEvent } from 'react'
import { describeError } from '../../app/notices'
import { Button } from '../../components/Button'
import { TextField } from '../../components/TextField'
import styles from './LoginView.module.css'
import { signIn } from './useAccount'

const REASONS: Record<string, string> = {
  invalid_credentials: 'E-Mail oder Passwort stimmt nicht.',
  email_not_confirmed: 'Dieses Konto ist noch nicht bestätigt.',
  over_request_rate_limit: 'Zu viele Versuche. Warte ein paar Minuten.',
}

export function LoginView() {
  const [state, setState] = useState<'idle' | 'busy'>('idle')
  const [message, setMessage] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setState('busy')
    setMessage('')
    try {
      await signIn(String(form.get('email')).trim(), String(form.get('password')))
    } catch (error) {
      setMessage(REASONS[(error as { code?: string }).code ?? ''] ?? describeError(error).replace(' Es wurde nichts gespeichert.', ''))
      setState('idle')
    }
  }

  return (
    <main className={styles.view}>
      <h1>Kleiderschrank</h1>
      <form className={styles.form} onSubmit={(e) => void submit(e)}>
        <TextField label="E-Mail" name="email" type="email" autoComplete="username" required />
        <TextField label="Passwort" name="password" type="password" autoComplete="current-password" required />
        <p role="alert" className={styles.message}>{message}</p>
        <Button type="submit" look="solid" disabled={state === 'busy'}>{state === 'busy' ? 'Moment …' : 'Anmelden'}</Button>
      </form>
    </main>
  )
}
