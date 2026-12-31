import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react'
import styles from './IconButton.module.css'

const PATHS = {
  up: 'M5 12.5 10 7.5l5 5',
  down: 'm5 7.5 5 5 5-5',
  left: 'M12.5 5 7.5 10l5 5',
  right: 'm7.5 5 5 5-5 5',
  close: 'm5 5 10 10M15 5 5 15',
  plus: 'M10 3.5v13M3.5 10h13',
  heart: 'M10 16.6 3.9 10.4a3.9 3.9 0 0 1 5.5-5.5l.6.6.6-.6a3.9 3.9 0 0 1 5.5 5.5L10 16.6Z',
  filter: 'M3 6h14M6 10h8M8.5 14h3',
  settings: 'M3 6h7m4 0h3M3 14h3m4 0h7M12 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM8 12a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z',
}

interface Look {
  icon: keyof typeof PATHS
  label: string
  isFilled?: boolean
}

const Icon = ({ icon, isFilled = false }: Omit<Look, 'label'>) => (
  <svg viewBox="0 0 20 20" width="20" height="20" fill={isFilled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[icon]} />
  </svg>
)

export function IconButton({ icon, label, isFilled, className = '', ...rest }: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} className={`${styles.button} ${className}`} {...rest}>
      <Icon icon={icon} isFilled={isFilled} />
    </button>
  )
}

export function IconLink({ icon, label, isFilled, className = '', ...rest }: Look & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a aria-label={label} className={`${styles.button} ${className}`} {...rest}>
      <Icon icon={icon} isFilled={isFilled} />
    </a>
  )
}
