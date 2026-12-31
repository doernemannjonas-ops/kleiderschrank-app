import type { ReactNode } from 'react'
import styles from './TextField.module.css'

/** Beschriftung über einer Auswahl, passend zu TextField. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.field}>
      <span className={styles.label} aria-hidden="true">{label}</span>
      {children}
    </div>
  )
}
