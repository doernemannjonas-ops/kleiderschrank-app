import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { goBack, redirect } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { IconButton } from '../../components/IconButton'
import { OutfitFigure } from '../../components/OutfitFigure'
import { Slider } from '../../components/Slider'
import { BASE_IMAGE } from '../../data/placeholders'
import { fitKey } from '../../data/store'
import { clampFit, moveFit, NEUTRAL_FIT, sameFit, SCALE } from '../../domain/fit'
import { resolveLayers } from '../../domain/outfit'
import { CANVAS, type Fit } from '../../domain/types'
import styles from './AdjustView.module.css'
import { useFitGesture } from './useFitGesture'

/** Ein Schritt der Pfeiltasten: 3 Bildpunkte der Leinwand */
const STEP = { x: 3 / CANVAS.width, y: 3 / CANVAS.height }

const DIRECTIONS = {
  left: { x: -1, y: 0, label: 'Nach links' },
  up: { x: 0, y: -1, label: 'Nach oben' },
  down: { x: 0, y: 1, label: 'Nach unten' },
  right: { x: 1, y: 0, label: 'Nach rechts' },
} as const

type Direction = keyof typeof DIRECTIONS

const KEYS: Record<string, Direction> = { ArrowLeft: 'left', ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'right' }

/** Position und Größe eines Teils festlegen. Gilt danach in jedem Outfit. */
export function AdjustView({ garmentId }: { garmentId: string }) {
  const { catalog, layers, fits, saveFit } = useWardrobe()
  const resolved = resolveLayers(layers, catalog)
  const active = resolved.find((l) => l.garment.id === garmentId)
  const key = active ? fitKey(active.garment.id, active.variant.id) : ''
  const saved = fits[key] ?? NEUTRAL_FIT

  const [fit, setFit] = useState<Fit>(saved)
  const stage = useRef<HTMLDivElement>(null)
  const gesture = useFitGesture(
    () => stage.current?.querySelector('[role="img"]')?.getBoundingClientRect() ?? CANVAS,
    setFit,
  )

  // Direkt aufgerufen, ohne dass das Teil getragen wird
  useEffect(() => {
    if (!active) redirect({ view: 'dress' })
  }, [active])
  if (!active) return null

  const nudge = (direction: Direction) => {
    const { x, y } = DIRECTIONS[direction]
    setFit((f) => moveFit(f, x * STEP.x, y * STEP.y))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const direction = KEYS[event.key]
    if (!direction) return
    event.preventDefault()
    nudge(direction)
  }
  const save = async () => {
    await saveFit(active.garment.id, active.variant.id, fit)
    goBack()
  }

  return (
    <main className={styles.view}>
      <div
        ref={stage}
        className={styles.stage}
        tabIndex={0}
        role="application"
        aria-label={`${active.garment.name} verschieben, auch mit den Pfeiltasten`}
        onKeyDown={onKeyDown}
        {...gesture}
      >
        <OutfitFigure
          baseImage={BASE_IMAGE}
          layers={resolved}
          fits={{ ...fits, [key]: fit }}
          label={active.garment.name}
          focusGarmentId={garmentId}
        />
      </div>

      <div className={styles.panel}>
        <header>
          <h1>{active.garment.name} anpassen</h1>
          <p>
            {active.garment.variants.length > 1 && `Variante „${active.variant.label}“. `}
            Ziehen verschiebt, zwei Finger ändern die Größe.
          </p>
        </header>
        <Slider
          label="Größe"
          display={`${(fit.scale * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`}
          min={SCALE.min}
          max={SCALE.max}
          step={0.005}
          value={fit.scale}
          onChange={(scale) => setFit((f) => clampFit({ ...f, scale }))}
        />
        <div className={styles.fine}>
          <span>Feinschritte</span>
          {(Object.keys(DIRECTIONS) as Direction[]).map((direction) => (
            <IconButton key={direction} icon={direction} label={DIRECTIONS[direction].label} onClick={() => nudge(direction)} />
          ))}
        </div>
        <div className={styles.actions}>
          <Button look="text" disabled={sameFit(fit, NEUTRAL_FIT)} onClick={() => setFit(NEUTRAL_FIT)}>Zurücksetzen</Button>
          <Button onClick={goBack}>Abbrechen</Button>
          <Button look="solid" onClick={() => void save()}>Speichern</Button>
        </div>
      </div>
    </main>
  )
}
