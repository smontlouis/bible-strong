/** Sizes of the bar, the same as in `selectionBar.css`. */
type Sizes = { height: number; button: number; dot: number; mark: number }

const FINE: Sizes = { height: 34, button: 31, dot: 23, mark: 39 }
const COARSE: Sizes = { height: 42, button: 39, dot: 30, mark: 41 }
const PADDING = 5
const SEPARATOR = 12
const LABEL_LETTER = 7.2
/** The icon, the chevron and the sides of a button that leads to another bar. */
const LABEL_FRAME = 50

/** Kept between the bar and the edges of the reader. */
export const BAR_MARGIN = 8
/** Between the bar and the line under it: the handles of the selection show through it. */
const BAR_GAP = 10
/** Under the last line, clear of the handle that hangs from it. */
const BAR_GAP_BELOW = 20
/** At the bottom of the reader, the chapter arrows and the play button. */
const CONTROLS_ROOM = 76
/** Of a long selection, what stays readable under a bar held at the top of the reader. */
const READABLE = 100

export const getBarSizes = (isCoarse: boolean) => (isCoarse ? COARSE : FINE)

export type BarLayout = {
  /** The colors, and the ways to mark, stand behind one button. */
  isCompact: boolean
  hasStudyLabel: boolean
}

/** What the bar can show at once in the width of the reader. */
export const getBarLayout = ({
  width,
  colors,
  marks,
  actions,
  studyLabel,
  isCoarse,
}: {
  width: number
  colors: number
  marks: number
  actions: number
  studyLabel: string
  isCoarse: boolean
}): BarLayout => {
  const size = getBarSizes(isCoarse)
  const room = width - BAR_MARGIN * 2
  const study = LABEL_FRAME + studyLabel.length * LABEL_LETTER
  // The actions, « … » and the separators around them
  const common = PADDING * 2 + SEPARATOR * 3 + (actions + 1) * size.button
  const full = common + study + colors * size.dot + (marks ? marks * size.mark + SEPARATOR : 0)
  if (full <= room) return { isCompact: false, hasStudyLabel: true }
  const compact = common + study + (marks ? 64 : 46)
  return { isCompact: true, hasStudyLabel: compact <= room }
}

export type Box = { left: number; top: number; right: number; bottom: number }

export type BarPlace = {
  left: number
  top: number
  /** The bar stands above the selection, over the top of a long one, or under a short one. */
  side: 'above' | 'over' | 'below'
}

/**
 * Above the first line of the selection, from where that line starts. Without room there, the bar
 * goes under the last line, or stays at the top of the reader while a long selection is read. A
 * selection scrolled out of the reader leaves the bar at the edge it went by.
 */
export const placeBar = ({
  bounds,
  column,
  selection,
  width,
  height,
  isRightToLeft,
}: {
  bounds: Box
  /** The lines of the text, which the bar does not leave when it fits in them. */
  column: Pick<Box, 'left' | 'right'>
  /** From the start of the first line to the bottom of the last one. */
  selection: { start: number; top: number; bottom: number }
  width: number
  height: number
  isRightToLeft: boolean
}): BarPlace => {
  const start = isRightToLeft ? selection.start - width : selection.start
  const inReader = { left: bounds.left + BAR_MARGIN, right: bounds.right - BAR_MARGIN }
  const inColumn = {
    left: Math.max(inReader.left, column.left - BAR_MARGIN),
    right: Math.min(inReader.right, column.right + BAR_MARGIN),
  }
  const room = inColumn.right - inColumn.left >= width ? inColumn : inReader
  const left = Math.max(room.left, Math.min(start, room.right - width))
  const highest = bounds.top + BAR_MARGIN
  const lowest = Math.max(highest, bounds.bottom - CONTROLS_ROOM - height)
  const above = selection.top - BAR_GAP - height
  const side =
    above >= highest ? 'above' : selection.bottom > highest + height + READABLE ? 'over' : 'below'
  const top = { above, over: highest, below: selection.bottom + BAR_GAP_BELOW }[side]
  return { left, top: Math.max(highest, Math.min(top, lowest)), side }
}
