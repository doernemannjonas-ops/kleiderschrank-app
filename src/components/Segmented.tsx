import styles from './Segmented.module.css'

interface Props<T extends string> {
  label: string
  options: { id: T; label: string }[]
  /** null = noch nichts gewählt */
  value: T | null
  onChange: (value: T) => void
  /** Umbrechen statt seitlich weiterlaufen */
  wrap?: boolean
}

/** Auswahl aus wenigen, sich ausschließenden Möglichkeiten. */
export function Segmented<T extends string>({ label, options, value, onChange, wrap = false }: Props<T>) {
  return (
    <div role="group" aria-label={label} className={`${styles.group} ${wrap ? styles.wrap : ''}`}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={styles.option}
          aria-pressed={option.id === value}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

interface ToggleProps<T extends string> {
  label: string
  options: { id: T; label: string }[]
  values: T[]
  onChange: (values: T[]) => void
}

/** Wie Segmented, aber mehrere Möglichkeiten gleichzeitig. */
export function ToggleGroup<T extends string>({ label, options, values, onChange }: ToggleProps<T>) {
  return (
    <div role="group" aria-label={label} className={`${styles.group} ${styles.wrap}`}>
      {options.map(({ id, label: text }) => {
        const isOn = values.includes(id)
        return (
          <button key={id} type="button" className={styles.option} aria-pressed={isOn} onClick={() => onChange(isOn ? values.filter((v) => v !== id) : [...values, id])}>
            {text}
          </button>
        )
      })}
    </div>
  )
}
