/**
 * The shape of a badge of « Étapes »: a hexagon standing on a point, its corners rounded like a
 * card's, in a box of 120 by 150 units. The picture runs to the edge, a fine outline sits inside it;
 * the chevrons sit under the bottom point, the laurel of the ninth level along the lower sides.
 */

export const VIEW = { width: 120, height: 150 }
export const CENTER = { x: 60, y: 68 }
/**
 * The radius of the badge (centre to point), its picture running to the edge as on the cards; the
 * fine outline of its metal runs a little inside the edge, and the back's text inside that.
 */
export const OUTER = 56
export const RING = 51
export const INNER = 48

const SQRT3 = Math.sqrt(3)

/** The six points of a hexagon standing on a point, from the top, clockwise. */
const corners = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, index) => {
    const angle = ((-90 + index * 60) * Math.PI) / 180
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) }
  })

/** A hexagon whose corners are rounded over `round` units of each side, as an SVG path. */
export const hexPath = (cx: number, cy: number, r: number, round = r * 0.16) => {
  const points = corners(cx, cy, r)
  const t = Math.min(round / r, 0.5)
  const along = (from: { x: number; y: number }, to: { x: number; y: number }) => ({
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
  })
  const parts = points.map((point, index) => {
    const before = points[(index + 5) % 6]
    const after = points[(index + 1) % 6]
    const start = along(point, before)
    const end = along(point, after)
    return { start, point, end }
  })
  const f = (n: number) => n.toFixed(2)
  return (
    `M${f(parts[0].end.x)} ${f(parts[0].end.y)}` +
    parts
      .slice(1)
      .concat(parts[0])
      .map(
        ({ start, point, end }) =>
          `L${f(start.x)} ${f(start.y)}Q${f(point.x)} ${f(point.y)} ${f(end.x)} ${f(end.y)}`
      )
      .join('') +
    'Z'
  )
}

/** The width of a hexagon of radius `r` standing on a point. */
export const hexWidth = (r: number) => r * SQRT3

/** The distance between two chevrons, from tip to tip: 9 units wide each, 5 apart. */
const CHEVRON_PITCH = 14

/** The chevrons of a level within its metal: three slots under the bottom point. */
export const CHEVRONS = [-1, 0, 1].map(slot => {
  // Apart by a little more than their round ends, so each chevron reads on its own.
  const x = CENTER.x + slot * CHEVRON_PITCH
  const y = CENTER.y + OUTER + 9
  return `M${x - 4.5} ${y - 2.5}l4.5 4.5l4.5 -4.5`
})

/**
 * The laurel of the ninth level: two branches rising along the lower sides, open at the top. It
 * lies inside the picture, between its backdrop and its object, clear of the metal outline.
 */
const LAUREL_RADIUS = 36
const polar = (degrees: number, radius: number) => {
  const angle = (degrees * Math.PI) / 180
  return { x: CENTER.x + radius * Math.cos(angle), y: CENTER.y + radius * Math.sin(angle) }
}
export const LAUREL_STEMS = [-1, 1].map(side => {
  const from = polar(90 + side * 18, LAUREL_RADIUS)
  const to = polar(90 + side * 128, LAUREL_RADIUS)
  return `M${from.x.toFixed(2)} ${from.y.toFixed(2)}A${LAUREL_RADIUS} ${LAUREL_RADIUS} 0 0 ${
    side === 1 ? 1 : 0
  } ${to.x.toFixed(2)} ${to.y.toFixed(2)}`
})
export const LAUREL_LEAVES = [-1, 1].flatMap(side =>
  Array.from({ length: 6 }, (_, index) =>
    [-1, 1].map(face => {
      const degrees = 90 + side * (28 + index * 19)
      const { x, y } = polar(degrees, LAUREL_RADIUS + face * 3.2)
      return {
        key: `${side}-${index}-${face}`,
        cx: x,
        cy: y,
        rotate: degrees + side * 90 - side * face * 32,
      }
    })
  ).flat()
)
