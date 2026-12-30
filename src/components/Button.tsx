import type { ButtonHTMLAttributes } from 'react'
import styles from './Button.module.css'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** solid = Hauptaktion, outline = Nebenaktion, text = zurückhaltend */
  look?: 'solid' | 'outline' | 'text' | 'danger'
}

export function Button({ look = 'outline', className = '', type = 'button', ...rest }: Props) {
  return <button type={type} className={`${styles.button} ${styles[look]} ${className}`} {...rest} />
}
