/** The pointer goes this far before a press becomes a move. */
export const DRAG_DISTANCE = 7

/** The press that ends a move is not a click on what lies under it. */
export const skipNextClick = () => {
  const skip = (click: MouseEvent) => {
    click.preventDefault()
    click.stopPropagation()
  }
  window.addEventListener('click', skip, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', skip, true), 300)
}

type Point = { x: number; y: number }

/**
 * Follows a press held and moved, until it is let go of (`onDrop`) or given up (`onCancel`, on
 * Escape). A press that hardly moves stays a press. Returns what stops following it.
 */
export const followPointer = (
  start: Point,
  {
    onMove,
    onDrop,
    onCancel,
    onEnd,
  }: {
    onMove: (point: Point) => void
    onDrop: (point: Point) => void
    onCancel?: () => void
    /** However it ends, moved or not. */
    onEnd?: () => void
  }
) => {
  let current: Point | null = null

  const handleMove = (move: PointerEvent) => {
    if (!current && Math.hypot(move.clientX - start.x, move.clientY - start.y) < DRAG_DISTANCE) {
      return
    }
    if (!current) {
      document.documentElement.dataset.tabDragging = 'true'
      window.getSelection()?.removeAllRanges()
    }
    move.preventDefault()
    // What the move starts on must not answer it.
    move.stopPropagation()
    current = { x: move.clientX, y: move.clientY }
    onMove(current)
  }
  const handleUp = (up: PointerEvent) => {
    const last = current
    if (last) skipNextClick()
    release()
    if (!last) return
    if (up.type === 'pointerup') onDrop(last)
    else onCancel?.()
  }
  const handleKeyDown = (key: KeyboardEvent) => {
    if (key.key !== 'Escape' || !current) return
    key.preventDefault()
    key.stopPropagation()
    skipNextClick()
    release()
    onCancel?.()
  }
  const noSelection = (selection: Event) => selection.preventDefault()

  window.addEventListener('pointermove', handleMove, true)
  window.addEventListener('pointerup', handleUp, true)
  window.addEventListener('pointercancel', handleUp, true)
  window.addEventListener('keydown', handleKeyDown, true)
  document.addEventListener('selectstart', noSelection)

  let isReleased = false
  const release = () => {
    if (isReleased) return
    isReleased = true
    window.removeEventListener('pointermove', handleMove, true)
    window.removeEventListener('pointerup', handleUp, true)
    window.removeEventListener('pointercancel', handleUp, true)
    window.removeEventListener('keydown', handleKeyDown, true)
    document.removeEventListener('selectstart', noSelection)
    delete document.documentElement.dataset.tabDragging
    onEnd?.()
  }
  return release
}
