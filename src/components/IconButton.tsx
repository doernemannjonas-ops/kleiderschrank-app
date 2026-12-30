import type { ButtonHTMLAttributes } from 'react'
import styles from './IconButton.module.css'

const PATHS = {
  up: 'M5 12.5 10 7.5l5 5',
  down: 'm5 7.5 5 5 5-5',
  left: 'M12.5 5 7.5 10l5 5',
  right: 'm7.5 5 5 5-5 5',
  close: 'm5 5 10 10M15 5 5 15',
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: keyof typeof PATHS
  label: string
}

export function IconButton({ icon, label, className = '', ...rest }: Props) {
  return (
    <button type="button" aria-label={label} className={`${styles.button} ${className}`} {...rest}>
      <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d={PATHS[icon]} />
      </svg>
    </button>
  )
}
