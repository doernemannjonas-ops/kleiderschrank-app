import styles from './Segmented.module.css'

interface Props<T extends string> {
  label: string
  options: { id: T; label: string }[]
  value: T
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
