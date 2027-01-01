// Maximum paragraph width, excluding each surface's horizontal padding.
export const READING_TEXT_MAX_WIDTH = 580
export const BIBLE_READING_HORIZONTAL_PADDING = 15
// The Bible header's selector pills start this far from the edge, a little before the text
export const BIBLE_HEADER_PILL_INSET = 10
// Space between two horizontal parallel columns
export const PARALLEL_COLUMN_GAP = 10
// Width of the horizontal parallel columns, from the first column's start to the last one's end
export const getParallelColumnsWidth = (columnCount: number, columnWidth: number) =>
  `calc(${columnCount} * (${columnWidth}vw - ${PARALLEL_COLUMN_GAP}px))`
export const PLAN_READING_HORIZONTAL_PADDING = 20

/** From this page width on, a computer's parallel columns read as a chapter alone does. */
export const MIN_ROOMY_PARALLEL_PAGE_WIDTH = 550
/** Narrower, a window is a phone's (WORKSPACE_SIDEBAR_BREAKPOINT, whose module needs React Native). */
const MIN_COMPUTER_WINDOW_WIDTH = 768
/** Under this width, a column would be too narrow for text at its normal size. */
const MIN_ROOMY_COLUMN_WIDTH = 260
/** The width of columns that cannot all fit: they scroll sideways, so they read at ease. */
const SCROLLED_ROOMY_COLUMN_WIDTH = 340

/** The room on each side of the text of a roomy column. */
const getRoomyColumnPadding = (columnWidth: number) => (columnWidth >= 400 ? 16 : 8)

/**
 * The columns of parallel reading where there is room, on a computer: they share the page, each
 * up to the width of a chapter read alone, and only scroll sideways once sharing it would leave
 * them too narrow. Undefined on a page too narrow for that, laid out as on a phone.
 */
export const getRoomyParallelColumns = ({
  windowWidth,
  pageWidth,
  columnCount,
}: {
  windowWidth: number
  pageWidth: number
  columnCount: number
}) => {
  if (windowWidth < MIN_COMPUTER_WINDOW_WIDTH || pageWidth < MIN_ROOMY_PARALLEL_PAGE_WIDTH) {
    return undefined
  }
  const share = Math.floor((pageWidth - 2 * BIBLE_READING_HORIZONTAL_PADDING) / columnCount)
  const width =
    share < MIN_ROOMY_COLUMN_WIDTH
      ? SCROLLED_ROOMY_COLUMN_WIDTH
      : Math.min(share, READING_TEXT_MAX_WIDTH + 2 * getRoomyColumnPadding(READING_TEXT_MAX_WIDTH))
  return { width, padding: getRoomyColumnPadding(width) }
}
