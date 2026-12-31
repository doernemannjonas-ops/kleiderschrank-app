import { useEffect, useRef, useState } from 'react'
import { goBack, redirect } from '../../app/router'
import { useAction } from '../../app/notices'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { OutfitFigure } from '../../components/OutfitFigure'
import { arrowKeys, PositionControls } from '../../components/PositionControls'
import { useGesture } from '../../components/useGesture'
import { Workspace } from '../../components/Workspace'
import { clampFit, moveFit, NEUTRAL_FIT, sameFit, SCALE, scaleFit } from '../../domain/fit'
import { resolveLayers } from '../../domain/outfit'
import { CANVAS, type Fit } from '../../domain/types'

/** Ein Feinschritt in Bildpunkten der Leinwand */
const STEP = 3

/** Position und Größe eines Teils festlegen. Gilt danach in jedem Outfit. */
export function AdjustView({ garmentId }: { garmentId: string }) {
  const { base, catalog, layers, saveFit } = useWardrobe()
  const { busy, run } = useAction()
  const resolved = resolveLayers(layers, catalog)
  const active = resolved.find((l) => l.garment.id === garmentId)

  const [fit, setFit] = useState<Fit>(active?.variant.fit ?? NEUTRAL_FIT)
  const stage = useRef<HTMLDivElement>(null)
  const gesture = useGesture(({ dx, dy, zoom }) => {
    const { width, height } = stage.current!.querySelector('[role="img"]')!.getBoundingClientRect()
    setFit((f) => scaleFit(moveFit(f, dx / width, dy / height), zoom))
  })

  // Direkt aufgerufen, ohne dass das Teil getragen wird
  useEffect(() => {
    if (!active) redirect({ view: 'dress' })
  }, [active])
  if (!active) return null

  const nudge = (x: number, y: number) =>
    setFit((f) => moveFit(f, (x * STEP) / CANVAS.width, (y * STEP) / CANVAS.height))
  const save = async () => {
    if (await run(() => saveFit(active.garment.id, active.variant.id, fit))) goBack()
  }

  return (
    <Workspace
      title={`${active.garment.name} anpassen`}
      hint={
        <>
          {active.garment.variants.length > 1 && `Variante „${active.variant.label}“. `}
          Ziehen verschiebt, zwei Finger ändern die Größe.
        </>
      }
      stageProps={{ ref: stage, onKeyDown: arrowKeys(nudge), ...gesture }}
      stage={
        <OutfitFigure
          baseImage={base.image}
          layers={resolved.map((l) => (l === active ? { ...l, variant: { ...l.variant, fit } } : l))}
          label={active.garment.name}
          focusGarmentId={garmentId}
        />
      }
      actions={
        <>
          <Button look="text" disabled={sameFit(fit, NEUTRAL_FIT)} onClick={() => setFit(NEUTRAL_FIT)}>Zurücksetzen</Button>
          <Button onClick={goBack}>Abbrechen</Button>
          <Button look="solid" disabled={busy} onClick={() => void save()}>Speichern</Button>
        </>
      }
    >
      <PositionControls
        scale={fit.scale}
        min={SCALE.min}
        max={SCALE.max}
        onScale={(scale) => setFit((f) => clampFit({ ...f, scale }))}
        onNudge={nudge}
      />
    </Workspace>
  )
}
