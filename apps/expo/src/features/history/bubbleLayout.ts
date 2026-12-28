/** The circle of the day the bubble opens from, held in the neck of the bubble. */
export const DAY_CIRCLE = 40
export const NECK_WIDTH = 52
/** From the day's centre to the bubble's edge. */
export const NECK_REACH = 32
/** The curve that joins the neck to the bubble. */
export const FILLET = 14
export const BUBBLE_RADIUS = 24
const MAX_WIDTH = 360
/** Keeps the neck of the first and last columns under the bubble, on a phone. */
const SIDE_MARGIN = 31
const EDGE_MARGIN = 8

export type BubbleLayout = {
  left: number
  top: number
  width: number
  height: number
  /** Whether the bubble stands above its day, or hangs below it. */
  above: boolean
  /** The neck's left edge, from the bubble's. */
  neckLeft: number
  /** The neck runs along that side of the bubble: a straight edge, without a corner. */
  flushLeft: boolean
  flushRight: boolean
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(Math.max(min, max), value))

/**
 * Where the bubble of a day goes on its page: on the side of the day with room for it, above when
 * both have, as tall as its content or as the room left.
 */
export const layoutBubble = ({
  center,
  page,
  insets,
  contentHeight,
}: {
  /** The day's centre on the page. */
  center: { x: number; y: number }
  page: { width: number; height: number }
  insets: { top: number; bottom: number }
  contentHeight: number
}): BubbleLayout => {
  const width = Math.min(MAX_WIDTH, page.width - 2 * SIDE_MARGIN)
  let left = clamp(center.x - width / 2, SIDE_MARGIN, page.width - SIDE_MARGIN - width)
  const minNeck = BUBBLE_RADIUS + FILLET
  let neckLeft = center.x - NECK_WIDTH / 2 - left
  const flushLeft = neckLeft < minNeck
  const flushRight = !flushLeft && neckLeft + NECK_WIDTH > width - minNeck
  if (flushLeft || flushRight) {
    left = center.x - NECK_WIDTH / 2 - (flushRight ? width - NECK_WIDTH : 0)
    left = clamp(left, EDGE_MARGIN, page.width - EDGE_MARGIN - width)
    neckLeft = flushRight ? width - NECK_WIDTH : 0
  }
  const roomAbove = center.y - NECK_REACH - insets.top - EDGE_MARGIN
  const roomBelow = page.height - insets.bottom - EDGE_MARGIN - center.y - NECK_REACH
  const above = roomAbove >= contentHeight || roomAbove >= roomBelow
  const height = Math.max(0, Math.min(contentHeight, above ? roomAbove : roomBelow))
  return {
    left,
    top: above ? center.y - NECK_REACH - height : center.y + NECK_REACH,
    width,
    height,
    above,
    neckLeft,
    flushLeft,
    flushRight,
  }
}

/**
 * The neck, drawn hanging from the bubble's lower edge: `FILLET` wider than itself on each side,
 * for the curves that join it.
 */
export const neckPath = (flushLeft: boolean, flushRight: boolean) => {
  const start = FILLET
  const end = FILLET + NECK_WIDTH
  const radius = NECK_WIDTH / 2
  // One point over the bubble, so that no line shows between them.
  return [
    flushLeft ? `M${start} -1` : `M0 -1V0A${FILLET} ${FILLET} 0 0 1 ${start} ${FILLET}`,
    `V${NECK_REACH}A${radius} ${radius} 0 0 0 ${end} ${NECK_REACH}`,
    flushRight ? 'V-1' : `V${FILLET}A${FILLET} ${FILLET} 0 0 1 ${end + FILLET} 0V-1`,
    'Z',
  ].join('')
}
