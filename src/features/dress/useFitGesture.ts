import { useRef, type PointerEvent } from 'react'
import { moveFit, scaleFit } from '../../domain/fit'
import type { Fit } from '../../domain/types'

interface Point {
  x: number
  y: number
}

const middle = (points: Point[]): Point => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
})

const spread = ([a, b]: Point[]) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0)

/**
 * Ein Finger oder die Maus verschiebt, zwei Finger ändern zusätzlich die Größe.
 * getCanvasSize liefert die angezeigte Größe der Leinwand in Pixeln.
 */
export function useFitGesture(
  getCanvasSize: () => { width: number; height: number },
  update: (change: (fit: Fit) => Fit) => void,
) {
  const pointers = useRef(new Map<number, Point>())

  const release = (event: PointerEvent) => {
    pointers.current.delete(event.pointerId)
  }

  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    },
    onPointerMove: (event: PointerEvent) => {
      if (!pointers.current.has(event.pointerId)) return
      const before = [...pointers.current.values()]
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
      const after = [...pointers.current.values()]

      const { width, height } = getCanvasSize()
      const from = middle(before)
      const to = middle(after)
      const zoom = spread(before) > 0 ? spread(after) / spread(before) : 1
      update((fit) => scaleFit(moveFit(fit, (to.x - from.x) / width, (to.y - from.y) / height), zoom))
    },
    onPointerUp: release,
    onPointerCancel: release,
  }
}
