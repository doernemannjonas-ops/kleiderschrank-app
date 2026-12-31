import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import styles from './TextField.module.css'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  /** Vorschläge beim Tippen */
  suggestions?: string[]
}

export function TextField({ label, suggestions = [], ...rest }: Props) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="text" autoComplete="off" list={suggestions.length > 0 ? `${id}-list` : undefined} {...rest} />
      {suggestions.length > 0 && (
        <datalist id={`${id}-list`}>
          {suggestions.map((text) => <option key={text} value={text} />)}
        </datalist>
      )}
    </div>
  )
}

/** Mehrzeiliges Feld, wächst mit dem Text. */
export function TextArea({ label, ...rest }: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={2} {...rest} />
    </div>
  )
}
