import type { PointerEvent } from 'react'

export type FieldMarker = 'ball' | 'first-down'
export type MoveFieldMarker = (marker: FieldMarker, yard: number) => void

const pointerStarts = new WeakMap<Element, { x: number; y: number }>()

export function fieldDragHandlers<T extends Element>(move: (event: PointerEvent<T>) => void) {
  return {
    onPointerDown(event: PointerEvent<T>) {
      if (!event.isPrimary || event.button !== 0) return
      pointerStarts.set(event.currentTarget, { x: event.clientX, y: event.clientY })
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerMove(event: PointerEvent<T>) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event)
    },
    onPointerUp(event: PointerEvent<T>) {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
      const start = pointerStarts.get(event.currentTarget)
      if (start && (event.clientX !== start.x || event.clientY !== start.y)) move(event)
    },
    onLostPointerCapture(event: PointerEvent<T>) {
      pointerStarts.delete(event.currentTarget)
    },
  }
}
