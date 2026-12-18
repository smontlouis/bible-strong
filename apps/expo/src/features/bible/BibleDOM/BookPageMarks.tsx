import type { RootStyles } from './BibleDOMWrapper'
import type { BookGeometry } from './bookPages'
import { INTERFACE_FONT } from './interfaceFont'
import { scaleFontSize } from './scaleFontSize'

/**
 * Reading mode, as in a printed book: the chapter's name above each page. It stays put while the
 * pages turn under it. No page numbers: a chapter's pages are not a reference anyone uses.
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
  const mark = (index: number, text: string) => (
    <div
      key={index}
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: 12 + topInset,
        left: geometry.paddingLeft + index * (geometry.columnWidth + geometry.gap),
        width: geometry.columnWidth,
        textAlign: 'center',
        fontFamily: INTERFACE_FONT,
        fontSize: scaleFontSize(13, fontSizeScale),
        lineHeight: '18px',
        color: colors[theme].grey,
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
        // A chapter's first page opens with its own title.
        page > 1 && page <= pageCount ? mark(index, title) : null
      )}
    </>
  )
}
