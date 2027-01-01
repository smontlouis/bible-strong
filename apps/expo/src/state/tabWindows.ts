import {
  MIN_TAB_COLUMN_WIDTH,
  MIN_TAB_ROW_HEIGHT,
  TAB_COLUMN_GAP,
  TAB_STRIP_HEIGHT,
  type TabColumn,
  type TabFloat,
} from './tabTables'

/** In pixels, from the reader's left and top edges. */
export type TabFrame = { left: number; top: number; width: number; height: number }

type ReaderSize = { width: number; height: number }

/** What a window leaves of the reader around it: its shadow and its edges stay in reach. */
const WINDOW_MARGIN = 8
const FIRST_WINDOW = { minWidth: 380, maxWidth: 560, widthShare: 0.42, heightShare: 0.62, top: 56 }
/** How far a window opens from another one in the same place. */
const CASCADE = 28
const WINDOW_GAP = 12

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

/** Where a Tab laid among the columns stands. */
export const getColumnFrame = (column: TabColumn, reader: ReaderSize): TabFrame => {
  // Two columns share the gap between them.
  const gap = TAB_COLUMN_GAP / 2
  const left = Math.round(column.start * reader.width) + (column.start > 0 ? gap : 0)
  const right = Math.round(column.end * reader.width) - (column.end < 1 ? gap : 0)
  // The names of the Tabs that take turns in this place stand above it.
  const roomAbove = column.strip ? TAB_STRIP_HEIGHT : column.top > 0 ? gap : 0
  const top = Math.round(column.top * reader.height) + roomAbove
  const roomBelow = Math.round((1 - column.bottom) * reader.height) + (column.bottom < 1 ? gap : 0)
  return { left, top, width: right - left, height: reader.height - roomBelow - top }
}

/** A window never leaves the reader, whatever the size of the browser's. */
export const keepInReader = (frame: TabFrame, reader: ReaderSize): TabFrame => {
  const width = clamp(frame.width, MIN_TAB_COLUMN_WIDTH, reader.width - 2 * WINDOW_MARGIN)
  const height = clamp(frame.height, MIN_TAB_ROW_HEIGHT, reader.height - 2 * WINDOW_MARGIN)
  return {
    width,
    height,
    left: clamp(frame.left, WINDOW_MARGIN, reader.width - WINDOW_MARGIN - width),
    top: clamp(frame.top, WINDOW_MARGIN, reader.height - WINDOW_MARGIN - height),
  }
}

export const getFloatFrame = ({ x, y, w, h }: TabFloat, reader: ReaderSize): TabFrame =>
  keepInReader(
    {
      left: Math.round(x * reader.width),
      top: Math.round(y * reader.height),
      width: Math.round(w * reader.width),
      height: Math.round(h * reader.height),
    },
    reader
  )

export const toTabFloat = (tabId: string, frame: TabFrame, reader: ReaderSize): TabFloat => ({
  tabId,
  x: frame.left / reader.width,
  y: frame.top / reader.height,
  w: frame.width / reader.width,
  h: frame.height / reader.height,
})

const getSharedArea = (a: TabFrame, b: TabFrame) =>
  Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top))

/** Where a Tab first floats: over the place it had, away from the windows already open. */
export const getFirstWindow = (
  from: TabFrame | undefined,
  windows: TabFrame[],
  reader: ReaderSize
): TabFrame => {
  const width = clamp(
    Math.min(reader.width * FIRST_WINDOW.widthShare, from?.width ?? Infinity),
    FIRST_WINDOW.minWidth,
    FIRST_WINDOW.maxWidth
  )
  const height = reader.height * FIRST_WINDOW.heightShare
  // A Tab that was not on screen comes at the right, clear of the start of the lines.
  const middle = from ? from.left + from.width / 2 : reader.width - 3 * WINDOW_MARGIN - width / 2
  const first = keepInReader(
    { left: Math.round(middle - width / 2), top: FIRST_WINDOW.top, width, height },
    reader
  )
  // Beside a window rather than over it, where there is room.
  const beside = windows.flatMap(({ left, width: otherWidth }) => [
    keepInReader({ ...first, left: left - WINDOW_GAP - width }, reader),
    keepInReader({ ...first, left: left + otherWidth + WINDOW_GAP }, reader),
  ])
  const getHidden = (frame: TabFrame) =>
    Math.max(0, ...windows.map(other => getSharedArea(frame, other) / (width * height)))
  let frame = [first, ...beside].reduce((best, candidate) =>
    getHidden(best) - getHidden(candidate) > 0.1 ? candidate : best
  )
  const isTaken = ({ left, top }: TabFrame) =>
    windows.some(
      other => Math.abs(other.left - left) < CASCADE && Math.abs(other.top - top) < CASCADE
    )
  for (let i = 0; i < windows.length && isTaken(frame); i++) {
    frame = keepInReader({ ...frame, left: frame.left - CASCADE, top: frame.top + CASCADE }, reader)
  }
  return frame
}

/** The edges of a window being dragged: -1 is the left or the top one, 1 the right or the bottom. */
export type WindowEdges = { x: -1 | 0 | 1; y: -1 | 0 | 1 }

/** A window whose edges moved. The opposite ones stay where they are. */
export const resizeWindow = (
  frame: TabFrame,
  edges: WindowEdges,
  move: { x: number; y: number },
  reader: ReaderSize
): TabFrame => {
  const right = frame.left + frame.width
  const bottom = frame.top + frame.height
  const left =
    edges.x === -1
      ? clamp(frame.left + move.x, WINDOW_MARGIN, right - MIN_TAB_COLUMN_WIDTH)
      : frame.left
  const top =
    edges.y === -1
      ? clamp(frame.top + move.y, WINDOW_MARGIN, bottom - MIN_TAB_ROW_HEIGHT)
      : frame.top
  const newRight =
    edges.x === 1
      ? clamp(right + move.x, left + MIN_TAB_COLUMN_WIDTH, reader.width - WINDOW_MARGIN)
      : right
  const newBottom =
    edges.y === 1
      ? clamp(bottom + move.y, top + MIN_TAB_ROW_HEIGHT, reader.height - WINDOW_MARGIN)
      : bottom
  return { left, top, width: newRight - left, height: newBottom - top }
}
