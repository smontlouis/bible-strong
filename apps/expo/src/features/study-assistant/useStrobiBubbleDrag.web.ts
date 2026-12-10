import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { useAtom } from 'jotai/react'
import { strobiBubblePositionAtom } from './strobiBubble'
import {
  clampBubbleOffset,
  isDrag,
  panelPlacement,
  type StrobiBubbleOffset,
} from './strobiBubblePosition'

/** The bubble's size in the wide workspace (`--bs-assistant-avatar-size` in assistant-modal.css). */
const WIDE_BUBBLE_SIZE = 58

type Press = {
  pointerId: number
  x: number
  y: number
  start: StrobiBubbleOffset
  moved: boolean
}

const viewportSize = () => ({ width: window.innerWidth, height: window.innerHeight })

/**
 * Lets the reader drag Strobi's bubble out of the way, in the wide workspace (web and desktop):
 * a press that moves carries it, a press that stays is a click and opens Strobi. Dropped, the
 * bubble keeps its place on this device, always whole inside the window, even once the window
 * shrinks. Off (a narrow window), the bubble sits in its corner, wherever it was dropped.
 */
export function useStrobiBubbleDrag({ enabled }: { enabled: boolean }) {
  const [saved, setSaved] = useAtom(strobiBubblePositionAtom)
  const [live, setLive] = useState<StrobiBubbleOffset | null>(null)
  const [viewport, setViewport] = useState(viewportSize)
  useEffect(() => {
    const resize = () => setViewport(viewportSize())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const press = useRef<Press | null>(null)
  // The click that ends a drag must not open or close Strobi.
  const dropped = useRef(false)

  const offset = enabled ? (live ?? saved) : null
  const position = offset ? clampBubbleOffset(offset, viewport, WIDE_BUBBLE_SIZE) : null

  const follow = (event: PointerEvent<HTMLElement>) => {
    const current = press.current
    if (!current || current.pointerId !== event.pointerId) return null
    const dx = event.clientX - current.x,
      dy = event.clientY - current.y
    if (!current.moved && !isDrag(dx, dy)) return null
    current.moved = true
    return clampBubbleOffset(
      { right: current.start.right - dx, bottom: current.start.bottom - dy },
      viewportSize(),
      WIDE_BUBBLE_SIZE
    )
  }
  const end = (event: PointerEvent<HTMLElement>, keep: boolean) => {
    const current = press.current
    if (!current || current.pointerId !== event.pointerId) return
    const next = keep ? (follow(event) ?? live) : live
    press.current = null
    if (!current.moved) return
    if (next) setSaved(next)
    setLive(null)
    dropped.current = true
    // A drop away from the bubble fires no click: the next press is a click again.
    window.setTimeout(() => {
      dropped.current = false
    }, 0)
  }

  const handlers = enabled
    ? {
        onPointerDown: (event: PointerEvent<HTMLElement>) => {
          if (event.button !== 0 || !event.isPrimary) return
          // Measured from where the bubble stands now: its corner, or where it was dropped.
          const anchor = event.currentTarget.parentElement ?? event.currentTarget
          const rect = anchor.getBoundingClientRect()
          press.current = {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            start: {
              right: window.innerWidth - rect.right,
              bottom: window.innerHeight - rect.bottom,
            },
            moved: false,
          }
          event.currentTarget.setPointerCapture?.(event.pointerId)
        },
        onPointerMove: (event: PointerEvent<HTMLElement>) => {
          const next = follow(event)
          if (next) setLive(next)
        },
        onPointerUp: (event: PointerEvent<HTMLElement>) => end(event, true),
        onPointerCancel: (event: PointerEvent<HTMLElement>) => end(event, false),
        onClick: (event: MouseEvent<HTMLElement>) => {
          if (!dropped.current) return
          dropped.current = false
          // Stops the trigger's own toggle, which runs after this handler.
          event.preventDefault()
        },
      }
    : {}

  return {
    /** `right` and `bottom` for the bubble's anchor, or nothing for its default corner. */
    style: position ? { right: position.right, bottom: position.bottom } : undefined,
    /** Where Strobi's window opens beside a moved bubble, or nothing for its default corner. */
    placement: position ? panelPlacement(position, viewport, WIDE_BUBBLE_SIZE) : null,
    dragging: live !== null,
    handlers,
    /** The reader moved the bubble: its menu offers to put it back in its corner. */
    moved: enabled && saved !== null,
    reset: () => setSaved(null),
  }
}
