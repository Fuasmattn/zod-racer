import { useCallback, type KeyboardEvent, type PointerEvent } from 'react'

export type ResizeGripProps = {
  size: number
  min: number
  max: number
  onResize: (size: number) => void
  label: string
  /** the pointer axis that resizes the pane: y is a horizontal bar, x a vertical one */
  axis?: 'x' | 'y'
  /** +1 when the pane grows as the pointer moves down/right, -1 when it grows up/left */
  grow?: 1 | -1
  className?: string
}

const STEP = 28

/**
 * The edge of a pane, as a handle.
 *
 * `grow` carries the geometry: the ledger's handle is its top edge, so the
 * pane grows as the pointer moves up (-1); the spec's handles are its far
 * edges, so it grows toward the pointer (+1). Pointer capture rather than
 * window listeners: the drag keeps following the pointer even when it leaves
 * the handle, which it will immediately.
 *
 * It is a real separator with arrow keys, not a mouse-only affordance — the
 * rest of this app can be driven from the keyboard and this should not be the
 * one thing that cannot.
 */
export default function ResizeGrip({
  size,
  min,
  max,
  onResize,
  label,
  axis = 'y',
  grow = -1,
  className,
}: ResizeGripProps) {
  const clamp = useCallback((value: number) => Math.min(max, Math.max(min, value)), [max, min])

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return
      event.preventDefault()
      const start = axis === 'x' ? event.clientX : event.clientY
      const startSize = size
      const element = event.currentTarget
      element.setPointerCapture(event.pointerId)

      const move = (e: globalThis.PointerEvent) => {
        const now = axis === 'x' ? e.clientX : e.clientY
        onResize(clamp(startSize + grow * (now - start)))
      }
      const up = () => {
        element.removeEventListener('pointermove', move)
        element.removeEventListener('pointerup', up)
        element.removeEventListener('pointercancel', up)
      }
      element.addEventListener('pointermove', move)
      element.addEventListener('pointerup', up)
      element.addEventListener('pointercancel', up)
    },
    [axis, clamp, grow, onResize, size],
  )

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const keys = axis === 'x' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
      const direction = event.key === keys[0] ? -1 : event.key === keys[1] ? 1 : 0
      if (direction === 0) return
      event.preventDefault()
      onResize(clamp(size + direction * grow * STEP))
    },
    [axis, clamp, grow, onResize, size],
  )

  return (
    <div
      className={className ? `grip ${className}` : 'grip'}
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'}
      aria-valuenow={Math.round(size)}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
    />
  )
}
