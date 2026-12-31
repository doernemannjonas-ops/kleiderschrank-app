import type { HTMLAttributes, ReactNode, Ref } from 'react'
import styles from './Workspace.module.css'

interface Props {
  title: string
  hint?: ReactNode
  /** Große Fläche mit Figur oder Foto, reagiert auf Gesten */
  stage: ReactNode
  stageProps?: HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> }
  /** Knöpfe am unteren Rand, der erste steht links */
  actions: ReactNode
  children?: ReactNode
}

/** Vollbild-Ansicht zum Bearbeiten: Bühne oben, Bedienung in Daumennähe, am Laptop nebeneinander. */
export function Workspace({ title, hint, stage, stageProps, actions, children }: Props) {
  const { className = '', ...stageRest } = stageProps ?? {}
  return (
    <main className={styles.view}>
      <div className={`${styles.stage} ${className}`} tabIndex={0} role="application" aria-label={title} {...stageRest}>
        {stage}
      </div>
      <div className={styles.panel}>
        <header>
          <h1>{title}</h1>
          {hint && <p className={styles.hint}>{hint}</p>}
        </header>
        {children}
        <div className={styles.actions}>{actions}</div>
      </div>
    </main>
  )
}
