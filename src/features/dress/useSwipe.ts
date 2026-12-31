import { useRef, type PointerEvent } from 'react'

const MIN_DISTANCE = 36

/** Kurzes Wischen zur Seite. height ist die Stelle, an der es begann: 0 = oben, 1 = unten. */
export function useSwipe(onSwipe: (step: 1 | -1, height: number) => void) {
  const start = useRef<{ id: number; x: number; y: number; height: number } | null>(null)
  return {
    onPointerDown: (event: PointerEvent) => {
      const box = event.currentTarget.getBoundingClientRect()
      // Ein zweiter Finger oder ein Knopf auf der Fläche ist kein Wischen
      start.current =
        event.isPrimary && !(event.target as Element).closest('button, a')
          ? { id: event.pointerId, x: event.clientX, y: event.clientY, height: (event.clientY - box.top) / box.height }
          : null
      if (start.current) event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerUp: (event: PointerEvent) => {
      const from = start.current
      start.current = null
      if (from?.id !== event.pointerId) return
      const dx = event.clientX - from.x
      if (Math.abs(dx) >= MIN_DISTANCE && Math.abs(dx) > 1.5 * Math.abs(event.clientY - from.y)) onSwipe(dx < 0 ? 1 : -1, from.height)
    },
    onPointerCancel: () => {
      start.current = null
    },
  }
}
