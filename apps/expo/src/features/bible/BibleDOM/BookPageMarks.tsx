import type { RootStyles } from './BibleDOMWrapper'
import type { BookGeometry } from './bookPages'
import { INTERFACE_FONT } from './interfaceFont'
import { scaleFontSize } from './scaleFontSize'

/**
 * Reading mode, as in a printed book: the chapter's name above each page and the page's number
 * under it. They stay put while the pages turn under them.
 */
export default function BookPageMarks({
  settings,
  geometry,
  spread,
  pageCount,
  title,
  topInset,
  rightToLeft = false,
}: RootStyles & {
  geometry: BookGeometry
  spread: number
  /** Pages of text in the chapter. */
  pageCount: number
  title: string
  topInset: number
  /** Hebrew: the right-hand page comes first. */
  rightToLeft?: boolean
}) {
  const { colors, theme, fontSizeScale } = settings
  // Each place on screen, from the left, and the page it shows
  const pages = Array.from(
    { length: geometry.pages },
    (_, index) => geometry.pages * spread + (rightToLeft ? geometry.pages - 1 - index : index) + 1
  )
  const mark = (index: number, edge: 'top' | 'bottom', text: string) => (
    <div
      key={`${edge}-${index}`}
      aria-hidden="true"
      style={{
        position: 'absolute',
        [edge]: edge == 'top' ? 12 + topInset : 16,
        left: geometry.paddingLeft + index * (geometry.columnWidth + geometry.gap),
        width: geometry.columnWidth,
        textAlign: 'center',
        fontFamily: INTERFACE_FONT,
        fontSize: scaleFontSize(13, fontSizeScale),
        lineHeight: '18px',
        color: colors[theme].tertiary,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        pointerEvents: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        zIndex: 1,
      }}
    >
      {text}
    </div>
  )
  return (
    <>
      {pages.map((page, index) =>
        page <= pageCount
          ? [
              // A chapter's first page opens with its own title.
              page > 1 ? mark(index, 'top', title) : null,
              mark(index, 'bottom', String(page)),
            ]
          : null
      )}
    </>
  )
}
