import type { KeyboardEvent } from 'react'
import { IconButton } from './IconButton'
import styles from './PositionControls.module.css'
import { Slider } from './Slider'

const DIRECTIONS = {
  left: { x: -1, y: 0, label: 'Nach links' },
  up: { x: 0, y: -1, label: 'Nach oben' },
  down: { x: 0, y: 1, label: 'Nach unten' },
  right: { x: 1, y: 0, label: 'Nach rechts' },
} as const

type Direction = keyof typeof DIRECTIONS

const KEYS: Record<string, Direction> = { ArrowLeft: 'left', ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'right' }

/** Ruft nudge mit der Richtung der gedrückten Pfeiltaste auf. */
export const arrowKeys = (nudge: (x: number, y: number) => void) => (event: KeyboardEvent) => {
  const direction = KEYS[event.key]
  if (!direction) return
  event.preventDefault()
  nudge(DIRECTIONS[direction].x, DIRECTIONS[direction].y)
}

interface Props {
  /** Größe als Faktor, 1 = 100 % */
  scale: number
  min: number
  max: number
  onScale: (scale: number) => void
  /** Ein kleiner Schritt in diese Richtung (-1, 0 oder 1 je Achse) */
  onNudge: (x: number, y: number) => void
}

export function PositionControls({ scale, min, max, onScale, onNudge }: Props) {
  return (
    <>
      <Slider
        label="Größe"
        display={`${(scale * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`}
        min={min}
        max={max}
        step={0.005}
        value={scale}
        onChange={onScale}
      />
      <div className={styles.fine}>
        <span>Feinschritte</span>
        {(Object.keys(DIRECTIONS) as Direction[]).map((direction) => {
          const { x, y, label } = DIRECTIONS[direction]
          return <IconButton key={direction} icon={direction} label={label} onClick={() => onNudge(x, y)} />
        })}
      </div>
    </>
  )
}
