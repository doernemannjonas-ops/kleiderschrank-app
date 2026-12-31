import { COLORS } from '../domain/colors'
import styles from './ColorPicker.module.css'

interface Props {
  label: string
  values: string[]
  /** Welche Farben zur Wahl stehen, ohne Angabe alle */
  options?: string[]
  onToggle: (color: string) => void
}

/** Farbmuster mit Namen. Was ein Tippen bewirkt, entscheidet die Ansicht. */
export function ColorPicker({ label, values, options, onToggle }: Props) {
  return (
    <div role="group" aria-label={label} className={styles.colors}>
      {COLORS.filter((c) => !options || options.includes(c.id)).map((color) => (
        <button key={color.id} type="button" className={styles.color} aria-pressed={values.includes(color.id)} onClick={() => onToggle(color.id)}>
          <Swatch color={color.id} />
          {color.label}
        </button>
      ))}
    </div>
  )
}

export const Swatch = ({ color }: { color: string }) => (
  <span className={styles.swatch} style={{ background: `var(--swatch-${color})` }} />
)
