import { useRef, type PointerEvent } from 'react'

interface Point {
  x: number
  y: number
}

export interface Gesture {
  /** Verschiebung und Mittelpunkt in Bildschirmpixeln */
  dx: number
  dy: number
  center: Point
  /** Größenänderung durch zwei Finger, sonst 1 */
  zoom: number
  fingers: number
}

const middle = (points: Point[]): Point => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
})

const spread = ([a, b]: Point[]) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0)

/** Ein Finger oder die Maus zieht, zwei Finger ziehen und ändern die Größe. */
export function useGesture(onGesture: (gesture: Gesture) => void) {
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
      const from = middle(before)
      const to = middle(after)
      onGesture({
        dx: to.x - from.x,
        dy: to.y - from.y,
        center: to,
        zoom: spread(before) > 0 ? spread(after) / spread(before) : 1,
        fingers: after.length,
      })
    },
    onPointerUp: release,
    onPointerCancel: release,
  }
}
