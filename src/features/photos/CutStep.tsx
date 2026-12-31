import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Button } from '../../components/Button'
import { Segmented } from '../../components/Segmented'
import { Slider } from '../../components/Slider'
import { useGesture } from '../../components/useGesture'
import { Workspace } from '../../components/Workspace'
import type { BodyBox } from '../../cutout/parts'
import { CANVAS } from '../../domain/types'
import styles from './CutStep.module.css'
import { MaskEditor, type CutResult, type Subject } from './maskEditor'

export type { CutResult } from './maskEditor'

const TOOLS = [
  { id: 'keep', label: 'Behalten' },
  { id: 'remove', label: 'Entfernen' },
  { id: 'move', label: 'Bewegen' },
] as const
type Tool = (typeof TOOLS)[number]['id']

const ZOOM = { min: 1, max: 8 }
const HOME = { x: 0, y: 0, zoom: 1 }

const MESSAGES = {
  detecting: 'Wird freigestellt …',
  empty: 'Nichts erkannt. Male mit „Behalten“ an, was bleiben soll.',
  failed: 'Die Erkennung ist nicht verfügbar. Male mit „Behalten“ an, was bleiben soll.',
  cutOff: 'Das Teil ist unten abgeschnitten. Besser ist ein Foto, das es ganz zeigt.',
  nothing: 'Es ist noch nichts ausgewählt.',
  full: 'Speichern fehlgeschlagen. Ist auf dem Gerät noch Platz frei?',
}

interface Props {
  title: string
  photo: HTMLCanvasElement
  /** Bereits gespeicherter Ausschnitt, der korrigiert wird */
  initial?: HTMLCanvasElement
  subject: Subject
  /** Oberteil, das in der Hose steckt */
  tucked: boolean
  /** Basisbild für die Vorschau */
  baseImage?: string
  /** Lage des Körpers auf dem Basisbild */
  reference?: BodyBox | null
  onSave: (result: CutResult) => Promise<void>
}

export function CutStep({ title, photo, initial, subject, tucked, baseImage, reference, onSave }: Props) {
  const view = useRef<HTMLCanvasElement>(null)
  const cursor = useRef<HTMLDivElement>(null)
  const [editor] = useState(() => new MaskEditor(photo, tucked))
  const [message, setMessage] = useState<keyof typeof MESSAGES | null>('detecting')
  const [tool, setTool] = useState<Tool>('keep')
  const [brush, setBrush] = useState(28)
  const [preview, setPreview] = useState(false)
  const [camera, setCamera] = useState(HOME)
  const [canUndo, setCanUndo] = useState(false)
  const [saving, setSaving] = useState(false)
  const fingers = useRef(new Set<number>())
  const painting = useRef(false)
  const frameRequest = useRef(0)
  const isBusy = message === 'detecting' || saving

  const draw = useCallback(() => {
    cancelAnimationFrame(frameRequest.current)
    frameRequest.current = requestAnimationFrame(() => {
      if (!view.current) return
      const color = getComputedStyle(view.current).getPropertyValue('--color-mask')
      editor.drawEditing(view.current, color)
    })
  }, [editor])

  const detect = useCallback(async () => {
    setMessage('detecting')
    setPreview(false)
    draw()
    const result = await editor.detect(subject, reference).catch(() => 'failed' as const)
    setMessage(result === 'found' ? null : result)
    setCanUndo(false)
    draw()
  }, [editor, subject, reference, draw])

  useEffect(() => {
    if (!initial) void detect()
    else
      void editor.restore(initial).then(() => {
        setMessage(null)
        draw()
      })
  }, [editor, initial, detect, draw])

  /** Bildschirmpunkt → Leinwand, berücksichtigt Zoom und Verschiebung */
  const toCanvas = (event: PointerEvent) => {
    const box = view.current!.getBoundingClientRect()
    const unit = CANVAS.width / box.width
    return { x: (event.clientX - box.left) * unit, y: (event.clientY - box.top) * unit, unit }
  }

  const zoomAt = (factor: number, x: number, y: number, dx = 0, dy = 0) =>
    setCamera((c) => {
      const zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, c.zoom * factor))
      if (zoom === ZOOM.min) return HOME
      const real = zoom / c.zoom
      return { zoom, x: x - (x - c.x) * real + dx, y: y - (y - c.y) * real + dy }
    })

  /** Mittelpunkt der Bühne als Nullpunkt */
  const fromCenter = (stage: Element, x: number, y: number) => {
    const box = stage.getBoundingClientRect()
    return [x - box.left - box.width / 2, y - box.top - box.height / 2] as const
  }

  const gesture = useGesture(({ dx, dy, zoom, center, fingers: count }) => {
    if (count < 2 && tool !== 'move' && !preview) return
    zoomAt(zoom, ...fromCenter(view.current!.parentElement!.parentElement!, center.x, center.y), dx, dy)
  })

  const stopPainting = (event: PointerEvent) => {
    fingers.current.delete(event.pointerId)
    if (event.pointerType !== 'mouse') cursor.current!.hidden = true
    if (!painting.current) return
    painting.current = false
    setCanUndo(true)
  }

  const showCursor = (event: PointerEvent) => {
    const circle = cursor.current!
    circle.hidden = tool === 'move' || preview || isBusy
    const [x, y] = fromCenter(event.currentTarget, event.clientX, event.clientY)
    circle.style.translate = `${x}px ${y}px`
  }

  const pointerHandlers = {
    onPointerDown: (event: PointerEvent) => {
      gesture.onPointerDown(event)
      fingers.current.add(event.pointerId)
      if (fingers.current.size > 1 && painting.current) {
        // Der zweite Finger will zoomen, nicht malen
        painting.current = false
        editor.undo()
        cursor.current!.hidden = true
        draw()
        return
      }
      if (tool === 'move' || preview || isBusy || fingers.current.size > 1 || event.button !== 0) return
      const { x, y, unit } = toCanvas(event)
      painting.current = true
      setMessage(null)
      editor.begin({ tool, size: brush * unit, points: [{ x, y }] })
      showCursor(event)
      draw()
    },
    onPointerMove: (event: PointerEvent) => {
      gesture.onPointerMove(event)
      if (fingers.current.size < 2) showCursor(event)
      if (!painting.current) return
      const { x, y } = toCanvas(event)
      editor.extend(x, y)
      draw()
    },
    onPointerUp: (event: PointerEvent) => {
      gesture.onPointerUp(event)
      stopPainting(event)
    },
    onPointerCancel: (event: PointerEvent) => {
      gesture.onPointerCancel(event)
      stopPainting(event)
    },
    onPointerLeave: () => {
      cursor.current!.hidden = true
    },
  }

  // Mausrad zoomt. Von Hand angemeldet, weil React Radbewegungen nicht abfangen kann.
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = stage.current!
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomAt(Math.exp(-event.deltaY / 400), ...fromCenter(element, event.clientX, event.clientY))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])

  const undo = () => {
    editor.undo()
    setCanUndo(editor.canUndo)
    draw()
  }
  const togglePreview = () => {
    if (preview) draw()
    else editor.drawLayer(view.current!)
    setPreview(!preview)
  }
  const save = async () => {
    setSaving(true)
    try {
      const result = await editor.export()
      if (result) await onSave(result)
      else setMessage('nothing')
    } catch {
      setMessage('full')
    }
    setSaving(false)
  }

  return (
    <Workspace
      title={title}
      hint="Rot wird entfernt. Mit einem Finger malen, mit zwei Fingern oder dem Mausrad zoomen."
      stageProps={{
        ref: stage,
        className: tool === 'move' ? undefined : styles.painting,
        onKeyDown: (event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === 'z' && canUndo) undo()
        },
        ...pointerHandlers,
      }}
      stage={
        <>
          <div
            className={styles.frame}
            role="img"
            aria-label={preview ? 'Vorschau' : 'Foto mit Maske'}
            style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})` }}
          >
            {preview && baseImage && <img src={baseImage} alt="" draggable={false} />}
            <canvas ref={view} width={CANVAS.width} height={CANVAS.height} />
          </div>
          <div ref={cursor} className={styles.cursor} style={{ width: brush, height: brush }} hidden />
          <p role="status" className={styles.message}>{saving ? 'Wird gespeichert …' : message && MESSAGES[message]}</p>
        </>
      }
      actions={
        <>
          <Button look="text" disabled={!canUndo || isBusy || preview} onClick={undo}>Rückgängig</Button>
          <Button disabled={isBusy} aria-pressed={preview} onClick={togglePreview}>{preview ? 'Bearbeiten' : 'Vorschau'}</Button>
          <Button look="solid" disabled={isBusy} onClick={() => void save()}>Speichern</Button>
        </>
      }
    >
      <div className={styles.tools}>
        <Segmented label="Werkzeug" options={[...TOOLS]} value={tool} onChange={setTool} />
        <Button look="text" className={styles.again} disabled={isBusy} onClick={() => void detect()}>Neu erkennen</Button>
      </div>
      <Slider label="Pinsel" display={`${brush} px`} min={6} max={90} step={2} value={brush} onChange={setBrush} />
    </Workspace>
  )
}
