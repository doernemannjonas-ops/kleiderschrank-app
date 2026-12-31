import { useLayoutEffect, useRef, useState } from 'react'
import { goBack } from '../../app/router'
import { Button } from '../../components/Button'
import { Picture } from '../../components/Picture'
import { arrowKeys, PositionControls } from '../../components/PositionControls'
import { Slider } from '../../components/Slider'
import { useGesture } from '../../components/useGesture'
import { Workspace } from '../../components/Workspace'
import { IDEAL_BODY, zoomPlacement, type Placement } from '../../cutout/placement'
import { CANVAS, type ImageRef } from '../../domain/types'
import styles from './AlignStep.module.css'

const STEP = 3
const RANGE = { min: 0.5, max: 1.5 }

interface Props {
  photo: HTMLCanvasElement
  placement: Placement
  /** Basisbild als Vorlage, fehlt beim Basisbild selbst */
  baseImage?: ImageRef
  /** Füße nicht im Bild */
  isCropped: boolean
  onChange: (change: (placement: Placement) => Placement) => void
  onAutomatic: () => void
  onDone: () => void
}

const percent = (value: number, total: number) => `${(value / total) * 100}%`

export function AlignStep({ photo, placement, baseImage, isCropped, onChange, onAutomatic, onDone }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const picture = useRef<HTMLDivElement>(null)
  const [reference] = useState(placement.scale)
  const [overlay, setOverlay] = useState(0.5)

  // Die Zeichenfläche selbst einhängen: Verschieben kostet so keine neue Berechnung
  useLayoutEffect(() => {
    picture.current!.replaceChildren(photo)
  }, [photo])

  const gesture = useGesture(({ dx, dy, zoom, center }) => {
    const box = frame.current!.getBoundingClientRect()
    const unit = CANVAS.width / box.width
    onChange((p) =>
      zoomPlacement(
        { ...p, x: p.x + dx * unit, y: p.y + dy * unit },
        zoom,
        (center.x - box.left) * unit,
        (center.y - box.top) * unit,
      ),
    )
  })
  const nudge = (x: number, y: number) => onChange((p) => ({ ...p, x: p.x + x * STEP, y: p.y + y * STEP }))

  return (
    <Workspace
      title="Foto ausrichten"
      hint={
        baseImage
          ? `Bring dich auf dem Foto mit dem Basisbild zur Deckung. Achte auf ${isCropped ? 'Kopf und Schultern' : 'Kopf, Schultern und Füße'}.`
          : 'Scheitel an die obere Linie, Füße an die untere, Körper auf die Mittellinie.'
      }
      stageProps={{ onKeyDown: arrowKeys(nudge), ...gesture }}
      stage={
        <div ref={frame} className={styles.frame} role="img" aria-label="Foto auf der Leinwand">
          <div
            ref={picture}
            className={styles.photo}
            style={{
              left: percent(placement.x, CANVAS.width),
              top: percent(placement.y, CANVAS.height),
              width: percent(photo.width * placement.scale, CANVAS.width),
              height: percent(photo.height * placement.scale, CANVAS.height),
            }}
          />
          {baseImage ? (
            <Picture image={baseImage} style={{ opacity: overlay }} />
          ) : (
            <>
              <span className={styles.guide} style={{ top: `${IDEAL_BODY.top * 100}%` }} />
              <span className={styles.guide} style={{ top: `${IDEAL_BODY.bottom * 100}%` }} />
              <span className={styles.middle} />
            </>
          )}
        </div>
      }
      actions={
        <>
          <Button look="text" onClick={onAutomatic}>Automatisch</Button>
          <Button onClick={goBack}>Zurück</Button>
          <Button look="solid" onClick={onDone}>Weiter</Button>
        </>
      }
    >
      {baseImage && (
        <Slider
          label="Basisbild einblenden"
          display={`${Math.round(overlay * 100)} %`}
          min={0}
          max={1}
          step={0.05}
          value={overlay}
          onChange={setOverlay}
        />
      )}
      <PositionControls
        scale={placement.scale / reference}
        min={RANGE.min}
        max={RANGE.max}
        onScale={(scale) =>
          onChange((p) => zoomPlacement(p, (scale * reference) / p.scale, CANVAS.width / 2, CANVAS.height / 2))
        }
        onNudge={nudge}
      />
    </Workspace>
  )
}
