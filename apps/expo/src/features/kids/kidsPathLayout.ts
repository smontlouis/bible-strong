import type { KidsCatalog, KidsSeries, PathObject } from './kidsCatalog'

/**
 * The geometry of the path. The scenery is one painting cut into 18 slices, composed for exactly
 * these places (`decor-bande/plan.py` in the project's files): move a stop, a sign or a height
 * and the strip has to be painted again. Everything is drawn for a width of 390 and scales.
 */
export const PATH_UNIT = 390
export const SLICE_COUNT = 18
const SLICE_HEIGHT = 780
const HERO = 1.3
/** How far down the opening picture its cloud hangs. */
const CLOUD_IN_HERO = 0.76
const MEDALLION = 112
/** How far a sign stands above its stop. */
const SIGN_ABOVE = 130

/** How much a sign grows with the page. */
export const signScale = (scale: number) => Math.min(1.4, Math.max(1, scale))

export type PathPoint = { x: number; y: number }
export type PathStop = PathPoint & {
  series: KidsSeries
  water: boolean
  color: string
  /** Its period's sign stands just above it. */
  opensPeriod: boolean
}
export type PathSegment = {
  from: PathPoint
  to: PathPoint
  /** The series whose stories light this stretch; none for the way in. */
  series?: KidsSeries
  water: boolean
  /** One place per story of the series. */
  lanterns: PathPoint[]
}
export type PathThing = PathObject & {
  key: string
  /** Where it stands: its centre for a still thing, the stretch it walks for a walker. */
  y: number
  segment: PathSegment
  order: number
}

export type KidsPathLayout = {
  scale: number
  /** The width of a medallion. */
  medallion: number
  height: number
  heroHeight: number
  signs: { index: number; x: number; y: number }[]
  stops: PathStop[]
  segments: PathSegment[]
  things: PathThing[]
  slices: { index: number; y: number; height: number }[]
  /** The heights the clouds are centred on. */
  clouds: number[]
  end: number
}

/** A point of the curve that leaves and arrives upright, as every stretch of the path does. */
export function pointOnSegment(from: PathPoint, to: PathPoint, t: number): PathPoint {
  const middle = (from.y + to.y) / 2
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const c = 3 * u * t * t
  const d = t * t * t
  return {
    x: a * from.x + b * from.x + c * to.x + d * to.x,
    y: a * from.y + b * middle + c * middle + d * to.y,
  }
}

/** A stretch measured along its curve: its length, and the point at any distance from its start. */
function measureCurve(from: PathPoint, to: PathPoint) {
  const points = Array.from({ length: 97 }, (_, index) => pointOnSegment(from, to, index / 96))
  const lengths = [0]
  for (let index = 1; index < points.length; index++)
    lengths.push(
      lengths[index - 1] +
        Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y)
    )
  const length = lengths[lengths.length - 1]
  const at = (distance: number): PathPoint => {
    const found = lengths.findIndex(value => value >= distance)
    const index = found < 0 ? lengths.length - 1 : Math.max(1, found)
    const share =
      (distance - lengths[index - 1]) / Math.max(0.001, lengths[index] - lengths[index - 1])
    return {
      x: points[index - 1].x + (points[index].x - points[index - 1].x) * share,
      y: points[index - 1].y + (points[index].y - points[index - 1].y) * share,
    }
  }
  return { length, at }
}

export const segmentCurve = ({ from, to }: PathSegment, top = 0) => {
  const middle = (from.y + to.y) / 2 - top
  return `M${from.x} ${from.y - top}C${from.x} ${middle} ${to.x} ${middle} ${to.x} ${to.y - top}`
}

export type PathTile = {
  left: number
  top: number
  width: number
  height: number
  /** What it draws of its height: the next band starts right there. */
  drawn: number
}

/**
 * The places a stretch covers, as bands no taller than `band` and only as wide as its line, which
 * reaches `reach` around the curve. Android keeps each drawing as a picture of its whole frame, and
 * most of the frame of a stretch is empty. `round` sets the edges on whole pixels. The frame of a
 * band runs `overlap` over the next, in whole points since react-native-svg cuts the rest off:
 * without that room a line shows between two bands on a screen of uneven density.
 */
export function stretchTiles(
  { from, to }: PathSegment,
  {
    top,
    height,
    band,
    reach,
    overlap,
    round,
  }: {
    top: number
    height: number
    band: number
    reach: number
    overlap: number
    round: (size: number) => number
  }
): PathTile[] {
  const points = Array.from({ length: 97 }, (_, index) => pointOnSegment(from, to, index / 96))
  const count = Math.max(1, Math.ceil(height / band))
  return Array.from({ length: count }, (_, index) => {
    const start = round(top + (height * index) / count)
    const end = round(top + (height * (index + 1)) / count)
    const xs = points.filter(({ y }) => y >= start - reach && y <= end + reach).map(({ x }) => x)
    const left = Math.max(0, round(Math.min(...xs) - reach))
    return {
      left,
      top: start,
      width: Math.ceil(Math.max(...xs) + reach - left),
      height: Math.ceil(end - start + (index < count - 1 ? overlap : 0)),
      drawn: end - start,
    }
  })
}

export function layoutPath(catalog: KidsCatalog, width: number): KidsPathLayout {
  const z = width / PATH_UNIT
  // Medallions, names and signs grow a little with the page, less than the scenery.
  const medallion = MEDALLION * Math.min(1.5, Math.max(1, z))
  const heroHeight = width * HERO
  const signs: KidsPathLayout['signs'] = []
  const stops: PathStop[] = []
  let y = heroHeight + 20 * z
  catalog.scenery.periods.forEach((period, index) => {
    y += 60 * z
    signs.push({ index, x: (index === 0 ? 0.375 : 0.5) * width, y })
    y += (index === 0 ? 160 : SIGN_ABOVE) * z
    let opensPeriod = true
    for (const background of period.bg) {
      for (const key of background.s) {
        const series = catalog.series.find(candidate => candidate.key === key)
        if (!series) continue
        stops.push({
          series,
          x: (stops.length % 2 ? 0.79 : 0.21) * width,
          y,
          water: !!background.water,
          color: background.c,
          opensPeriod,
        })
        opensPeriod = false
        y += (key === 'jonas' ? 580 : Math.max(225, series.stories.length * 12.5 + 125)) * z
      }
    }
  })
  const end = y + 40 * z
  const height = end + 330 * z

  const segments: PathSegment[] = [
    {
      from: { x: width / 2, y: heroHeight - 70 * z },
      to: stops[0],
      water: false,
      lanterns: [],
    },
  ]
  const things: PathThing[] = []
  stops.forEach((stop, index) => {
    const next = stops[index + 1]
    const to: PathPoint = next ?? { x: width / 2, y: end }
    const count = stop.series.stories.length
    // The lanterns run evenly from one medallion's edge to the next, behind the sign that may stand
    // on the way.
    const { length, at } = measureCurve(stop, to)
    const clear = 16 * z
    const first = medallion / 2 + clear
    const last = length - (next ? medallion / 2 + clear : clear)
    const segment: PathSegment = {
      from: stop,
      to,
      series: stop.series,
      water: stop.water,
      lanterns: stop.series.stories.map((_, story) =>
        at(first + (last - first) * (count > 1 ? story / (count - 1) : 0.5))
      ),
    }
    segments.push(segment)
    const middle = (stop.y + to.y) / 2
    catalog.scenery.objects[stop.series.key]?.forEach((thing, order) => {
      things.push({
        ...thing,
        key: `${stop.series.key}-${order}`,
        y: thing.m === 'va' ? middle : middle + ((next?.opensPeriod ? -30 : 14) + thing.dy) * z,
        segment,
        order: index,
      })
    })
  })

  // Clouds pass over everything, so each one hangs where a stretch is clear: it may brush a
  // medallion or a sign as the page slides, but never hides a name for long.
  const clouds = [heroHeight * CLOUD_IN_HERO]
  stops.slice(0, -1).forEach((stop, index) => {
    const next = stops[index + 1]
    const top = stop.y + 55 * z
    const bottom = next.y - (next.opensPeriod ? 185 : 55) * z
    const y = (top + bottom) / 2
    if (bottom - top >= 115 * z && y - clouds[clouds.length - 1] >= 560 * z) clouds.push(y)
  })

  return {
    scale: z,
    medallion,
    height,
    clouds,
    heroHeight,
    signs,
    stops,
    segments,
    things,
    slices: Array.from({ length: SLICE_COUNT }, (_, index) => {
      const top = index * SLICE_HEIGHT * z
      return {
        index,
        y: top,
        height: index < SLICE_COUNT - 1 ? SLICE_HEIGHT * z : height - top,
      }
    }),
    end,
  }
}

/** Evenly spaced points along a stretch, so a walker keeps the same pace on every curve. */
export function walkTable({ from, to }: PathSegment, steps = 32) {
  const { length, at } = measureCurve(from, to)
  const table = Array.from({ length: steps + 1 }, (_, step) => at((length * step) / steps))
  return { length, xs: table.map(({ x }) => x), ys: table.map(({ y }) => y) }
}
