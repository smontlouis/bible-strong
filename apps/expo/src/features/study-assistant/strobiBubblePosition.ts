/**
 * Where the reader dragged Strobi's bubble in the wide workspace (web and desktop), as its
 * distance from the window's bottom-right corner, the corner it sits in by default. Measured from
 * that corner, the bubble keeps its place beside the content when the window grows.
 */
export type StrobiBubbleOffset = { right: number; bottom: number }

/** The gap kept between the bubble and the window's edges. */
export const BUBBLE_EDGE_GAP = 12
/** Opened, the bubble grows by half, up and to the left (`transform-origin: bottom right`). */
const OPEN_SCALE = 1.5

/**
 * Keeps the bubble whole inside the window, opened or not: the room it needs is its size once
 * grown, plus the gap to the edges. A window too small for it puts it back in the corner.
 */
export function clampBubbleOffset(
  offset: StrobiBubbleOffset,
  viewport: { width: number; height: number },
  size: number
): StrobiBubbleOffset {
  const room = size * OPEN_SCALE + BUBBLE_EDGE_GAP
  const clamp = (value: number, max: number) =>
    Math.round(Math.min(Math.max(value, BUBBLE_EDGE_GAP), Math.max(BUBBLE_EDGE_GAP, max)))
  return {
    right: clamp(offset.right, viewport.width - room),
    bottom: clamp(offset.bottom, viewport.height - room),
  }
}

/** A press that moves less than this is a click: it opens Strobi rather than moving it. */
export const DRAG_THRESHOLD = 5

export const isDrag = (dx: number, dy: number) => Math.hypot(dx, dy) >= DRAG_THRESHOLD

/**
 * Where Strobi's window opens beside a moved bubble: on the side of the window with more room,
 * above or below it, and stretching toward the window's middle, from its left or its right edge.
 */
export function panelPlacement(
  offset: StrobiBubbleOffset,
  viewport: { width: number; height: number },
  size: number
): { side: 'top' | 'bottom'; align: 'start' | 'end' } {
  const centerX = viewport.width - offset.right - size / 2
  const centerY = viewport.height - offset.bottom - size / 2
  return {
    side: centerY < viewport.height / 2 ? 'bottom' : 'top',
    align: centerX < viewport.width / 2 ? 'start' : 'end',
  }
}
