import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './Button.module.css'

interface Look {
  /** solid = Hauptaktion, outline = Nebenaktion, text = zurückhaltend */
  look?: 'solid' | 'outline' | 'text' | 'danger'
}

const classOf = (look: Look['look'] = 'outline', className = '') => `${styles.button} ${styles[look]} ${className}`

export function Button({ look, className, type = 'button', ...rest }: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={classOf(look, className)} {...rest} />
}

/** Sieht aus wie ein Knopf, führt aber zu einer anderen Ansicht. */
export function ButtonLink({ look, className, ...rest }: Look & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a className={classOf(look, className)} {...rest} />
}

interface FileButtonProps extends Look {
  children: ReactNode
  accept?: string
  /** Öffnet am Handy gleich die Kamera */
  camera?: boolean
  disabled?: boolean
  onFile: (file: File) => void
}

/** Öffnet die Dateiauswahl des Geräts, am Handy die Galerie. */
export function FileButton({ look, children, accept = 'image/*', camera = false, disabled, onFile }: FileButtonProps) {
  return (
    <label className={classOf(look, styles.file)} data-disabled={disabled || undefined}>
      {children}
      <input
        type="file"
        className="visually-hidden"
        accept={accept}
        capture={camera ? 'environment' : undefined}
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = '' // dasselbe Foto lässt sich erneut wählen
          if (file) onFile(file)
        }}
      />
    </label>
  )
}
