import type { RootStyles } from './BibleDOMWrapper'
import type { BookGeometry } from './bookPages'
import { INTERFACE_FONT } from './interfaceFont'
import { scaleFontSize } from './scaleFontSize'

/**
 * Reading mode, as in a printed book: the chapter's name above each page. It stays put while the
 * pages turn under it. No page numbers: a chapter's pages are not a reference anyone uses. While
 * the reading controls show, the last page on screen says instead how much of the chapter is left.
 * A bookmarked chapter keeps a ribbon at the top of its right-hand page.
 */
export default function BookPageMarks({
  settings,
  geometry,
  spread,
  pageCount,
  title,
  topInset,
  rightToLeft = false,
  controlsShown = false,
  bookmarkColor,
  pagesLeft,
}: RootStyles & {
  geometry: BookGeometry
  spread: number
  /** Pages of text in the chapter. */
  pageCount: number
  title: string
  topInset: number
  /** Hebrew: the right-hand page comes first. */
  rightToLeft?: boolean
  /** The reading controls show: the chapter's remaining pages take the last title's place. */
  controlsShown?: boolean
  /** What to say of the pages left after those on screen. */
  pagesLeft: (count: number) => string
  /** The chapter's bookmark: a ribbon hangs from the top of the right-hand page, as a book's. */
  bookmarkColor?: string
}) {
  const { colors, theme, fontSizeScale } = settings
  // Each place on screen, from the left, and the page it shows
  const pages = Array.from(
    { length: geometry.pages },
    (_, index) => geometry.pages * spread + (rightToLeft ? geometry.pages - 1 - index : index) + 1
  )
  const lastOnScreen = Math.min(pageCount, Math.max(...pages))
  const fade = (shown: boolean) => ({
    gridArea: '1 / 1',
    opacity: shown ? 1 : 0,
    transition: 'opacity 200ms ease',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  })
  const mark = (index: number, page: number) => {
    // A chapter's first page opens with its own title.
    const titled = page > 1
    const counts = page == lastOnScreen
    if (!titled && !counts) return null
    return (
      <div
        key={index}
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 12 + topInset,
          left: geometry.paddingLeft + index * (geometry.columnWidth + geometry.gap),
          width: geometry.columnWidth,
          display: 'grid',
          textAlign: 'center',
          fontFamily: INTERFACE_FONT,
          fontSize: scaleFontSize(13, fontSizeScale),
          lineHeight: '18px',
          color: colors[theme].grey,
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          zIndex: 1,
        }}
      >
        {titled && <span style={fade(!(counts && controlsShown))}>{title}</span>}
        {counts && <span style={fade(controlsShown)}>{pagesLeft(pageCount - lastOnScreen)}</span>}
      </div>
    )
  }
  const ribbon = bookmarkColor ? (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: 0,
        left:
          geometry.paddingLeft +
          geometry.pages * geometry.columnWidth +
          (geometry.pages - 1) * geometry.gap -
          28,
        width: 14,
        height: 30 + topInset,
        background: bookmarkColor,
        clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 6px), 0 100%)',
        pointerEvents: 'none',
        zIndex: 2,
      }}
    />
  ) : null
  return (
    <>
      {pages.map((page, index) => (page <= pageCount ? mark(index, page) : null))}
      {ribbon}
    </>
  )
}
