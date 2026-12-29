import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'
import { findPageVerse } from './biblePage'

/**
 * Book reading: a foldable half open and held like a book shows the chapter two pages at a time,
 * one on each side of the fold. CSS columns cut the chapter into pages of the screen's height; the
 * gutter between the two pages on screen sits on the fold. Turning a page slides the columns by a
 * spread; past the last spread the reader moves on to the next chapter.
 */
export type BookPageTurn = {
  direction: 'next' | 'previous'
  id: number
  /**
   * The application draws the turn itself (the iOS page curl, over a copy of the screen), and
   * shows the wait for the next chapter: the page waits longer for it.
   */
  instant?: boolean
}

/** How a turn asked by the application ended: on another spread, or nowhere to go. */
export type BookPageTurnOutcome = 'turned' | 'refused'

/**
 * Two pages side by side on a screen turned on its side and large enough (a landscape iPad, an
 * iPhone Duo open flat); one page otherwise, also on a small screen on its side (an iPhone, a
 * folded iPhone Duo), where two would hold a few words a line.
 */
export const BOOK_TWO_PAGES_MIN_WIDTH = 900
export const BOOK_TWO_PAGES_MIN_HEIGHT = 600
export const pagesFor = (width: number, height: number): 1 | 2 =>
  width > height && width >= BOOK_TWO_PAGES_MIN_WIDTH && height >= BOOK_TWO_PAGES_MIN_HEIGHT ? 2 : 1

/** Gutter between two columns: the fold runs down its middle. */
export const BOOK_GUTTER = 64
/**
 * Room between the text and the screen's side, as Books leaves it: a tenth of a page's width,
 * within bounds (about 45 pt on a folded iPhone Duo, 60 pt on a wide screen).
 */
const BOOK_EDGE_MARGIN_SHARE = 0.1
const BOOK_EDGE_MARGIN_MIN = 24
const BOOK_EDGE_MARGIN_MAX = 60
/** Room kept under the text when the application gives none (reading mode has no footer). */
export const BOOK_FOOTER_ROOM = 52
/** Room under the text where the screen has no home bar (the web, Android's buttons). */
export const BOOK_BOTTOM_GAP = 16
/** Room kept above the text for the running title (reading mode has no header). */
export const BOOK_HEADER_ROOM = 38
/** Room a selected or highlighted word may take past its column. */
const BOOK_CLIP_SLACK = 8

export type BookGeometry = {
  /** Pages on screen at a time: two in landscape, one upright (reading mode on a phone). */
  pages: 1 | 2
  columnWidth: number
  /** Room between two pages of text: the fold's gutter, or the two margins of a lone page. */
  gap: number
  paddingLeft: number
  paddingRight: number
  /** Horizontal distance from one spread to the next. */
  stride: number
}

/** Room on each side of the page that the text leaves to what floats there. */
export type BookSideRoom = { left: number; right: number }
const NO_SIDE_ROOM: BookSideRoom = { left: 0, right: 0 }

/**
 * A page keeps a line a reader takes in at a glance, however wide the screen: a lone page, and
 * each page of a spread (a full-screen browser would otherwise stretch them across the screen).
 */
const BOOK_COLUMN_MAX = 620

/**
 * Two columns of the same width, the gutter centred on the fold (`creaseX`, from the page's left
 * edge). A fold off the page's middle (a camera column on one side) leaves a wider margin on the
 * other side. Upright, one page fills the screen, centred, and the next one lies a screen further.
 */
export const getBookGeometry = (
  width: number,
  creaseX: number,
  pages: 1 | 2 = 2,
  edgeMargin?: number,
  sideRoom: BookSideRoom = NO_SIDE_ROOM
): BookGeometry => {
  const pageWidth = pages == 1 ? width : Math.min(creaseX, width - creaseX)
  const margin =
    edgeMargin ??
    Math.min(
      BOOK_EDGE_MARGIN_MAX,
      Math.max(BOOK_EDGE_MARGIN_MIN, Math.round(pageWidth * BOOK_EDGE_MARGIN_SHARE))
    )
  // The text keeps clear of what floats over a side, when told to, and the margin counts from
  // there.
  const leftEdge = sideRoom.left + margin
  const rightEdge = sideRoom.right + margin
  if (pages == 1) {
    // Centred between the two edges, not on the screen: a column on one side (the status bar's,
    // on an iPhone Duo held open upright) leaves the other side its own margin only.
    const room = Math.max(0, width - leftEdge - rightEdge)
    const columnWidth = Math.max(120, Math.min(BOOK_COLUMN_MAX, room))
    const paddingLeft = Math.max(0, leftEdge + (room - columnWidth) / 2)
    const paddingRight = Math.max(0, width - paddingLeft - columnWidth)
    return {
      pages,
      columnWidth,
      gap: paddingLeft + paddingRight,
      paddingLeft,
      paddingRight,
      stride: columnWidth + paddingLeft + paddingRight,
    }
  }
  const half = BOOK_GUTTER / 2
  const columnWidth = Math.max(
    120,
    Math.min(BOOK_COLUMN_MAX, creaseX - half - leftEdge, width - rightEdge - creaseX - half)
  )
  return {
    pages,
    columnWidth,
    gap: BOOK_GUTTER,
    paddingLeft: Math.max(0, creaseX - half - columnWidth),
    paddingRight: Math.max(0, width - (creaseX + half + columnWidth)),
    stride: 2 * (columnWidth + BOOK_GUTTER),
  }
}

/**
 * The column (page) of the chapter an element starts on. Right to left (Hebrew), the first column
 * is the right-hand one and the next ones lie to its left.
 */
const columnOf = (
  element: Element,
  container: HTMLElement,
  geometry: BookGeometry,
  rightToLeft = false
) => {
  const box = element.getBoundingClientRect()
  const page = container.getBoundingClientRect()
  const from = rightToLeft
    ? page.right - geometry.paddingRight - box.right
    : box.left - page.left - geometry.paddingLeft
  return Math.round(from / (geometry.columnWidth + geometry.gap))
}

/** Where a spread lies: the columns slide left, or right when they run right to left. */
const spreadShift = (spread: number, geometry: BookGeometry, rightToLeft = false) =>
  `translateX(${(rightToLeft ? 1 : -1) * spread * geometry.stride}px)`

/** Spreads of a column box whose overflow columns run to `scrollWidth`. */
export const countBookSpreads = (scrollWidth: number, geometry: BookGeometry) => {
  const columns = Math.max(
    1,
    Math.round(
      (scrollWidth - geometry.paddingLeft + geometry.gap) / (geometry.columnWidth + geometry.gap)
    )
  )
  return Math.ceil(columns / geometry.pages)
}

/**
 * The card announcing the next chapter (`[data-book-next-chapter]`) shows only when the chapter's
 * last page is a left-hand one: it fills the empty right-hand page, a page high, and never makes a
 * spread of its own. A lone page never shows it: turning past the last page is enough.
 */
const placeNextChapterCard = (
  container: HTMLElement,
  geometry: BookGeometry,
  rightToLeft = false
) => {
  const card = container.querySelector<HTMLElement>('[data-book-next-chapter]')
  const columns = () =>
    Math.max(
      1,
      Math.round(
        (container.scrollWidth - geometry.paddingLeft + geometry.gap) /
          (geometry.columnWidth + geometry.gap)
      )
    )
  if (!card) return columns()
  if (geometry.pages == 1) {
    card.style.display = 'none'
    return columns()
  }
  const style = getComputedStyle(container)
  const pageHeight =
    container.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
  card.style.height = `${Math.max(0, Math.floor(pageHeight) - 1)}px`
  card.style.display = 'flex'
  const column = columnOf(card, container, geometry, rightToLeft)
  if (column % 2 == 0) card.style.display = 'none'
  return column % 2 == 0 ? columns() : columns() - 1
}

/** How long a still spread waits for the next chapter before giving up on the turn. */
const CHAPTER_TURN_TIMEOUT = 2500
// Under the application's curl the wait is shown (a spinner under the finger): it may last longer.
const CURLED_CHAPTER_TURN_TIMEOUT = 10000

type FaceOptions = {
  geometry: BookGeometry
  pageColor: string
  rightToLeft?: boolean
}

/**
 * A copied picture has no size until it decodes again, which would pull the text up and lay out
 * the copy's columns differently from the page: each copy keeps the size the page gave it.
 */
const keepMediaSizes = (source: HTMLElement, copy: HTMLElement) => {
  const selector = 'img, video, canvas, iframe, svg'
  const sources = source.querySelectorAll<HTMLElement>(selector)
  const copies = copy.querySelectorAll<HTMLElement>(selector)
  sources.forEach((element, index) => {
    const target = copies[index]
    if (!target) return
    const { width, height } = element.getBoundingClientRect()
    target.style.width = `${width}px`
    target.style.height = `${height}px`
  })
}

/** A still copy of the text as the page lays it out now. */
const copyText = (container: HTMLElement) => {
  const copy = container.cloneNode(true) as HTMLElement
  keepMediaSizes(container, copy)
  copy.style.transition = 'none'
  copy.style.animation = 'none'
  return copy
}

/** A spread on the page's ground, from a still copy of the text. */
const makeFace = (
  text: HTMLElement,
  spread: number,
  { geometry, pageColor, rightToLeft }: FaceOptions
) => {
  const clipLeft = Math.max(0, geometry.paddingLeft - BOOK_CLIP_SLACK)
  const clipRight = Math.max(0, geometry.paddingRight - BOOK_CLIP_SLACK)
  const element = document.createElement('div')
  element.setAttribute('aria-hidden', 'true')
  Object.assign(element.style, {
    position: 'absolute',
    inset: '0',
    overflow: 'hidden',
    pointerEvents: 'none',
    background: pageColor,
    clipPath: `inset(0 ${clipRight}px 0 ${clipLeft}px)`,
  })
  const copy = text.cloneNode(true) as HTMLElement
  copy.style.transform = spreadShift(spread, geometry, rightToLeft)
  element.appendChild(copy)
  return element
}

/**
 * Keeps the spread on screen still while the next chapter loads under it: returns the call that
 * lifts the hold.
 */
export const holdSpread = ({
  surface,
  container,
  spread,
  ...options
}: FaceOptions & { surface: HTMLElement; container: HTMLElement; spread: number }) => {
  const hold = makeFace(copyText(container), spread, options)
  hold.style.zIndex = '4'
  surface.append(hold)
  return { release: () => hold.remove() }
}

export const useBookPages = ({
  enabled,
  containerRef,
  surfaceRef,
  creaseX,
  pageTurn,
  contentKey,
  layoutKey,
  onEdge,
  footerRoom = BOOK_FOOTER_ROOM,
  topInset = 0,
  pageColor,
  onTurnSettled,
  fixedPageCount,
  rightToLeft = false,
  edgeMargin,
  sideRoom,
}: {
  enabled: boolean
  containerRef: RefObject<HTMLDivElement | null>
  surfaceRef: RefObject<HTMLDivElement | null>
  creaseX?: number
  pageTurn?: BookPageTurn
  /** Changes with the chapter: a new chapter opens on its first spread (or its last, going back). */
  contentKey: string
  /** Changes with anything that moves the text (verses, font, size): the spreads are counted again. */
  layoutKey: string
  /**
   * Past the first or the last spread: the reader turns to the adjacent chapter. Resolves whether
   * it did.
   */
  onEdge: (direction: BookPageTurn['direction']) => Promise<boolean>
  /** Room under the text when the audio player floats there (at least the footer's). */
  footerRoom?: number
  /** The status bar over the page's top, while iOS keeps it shown. */
  topInset?: number
  /** The page's ground, under the still copy of the text held while a chapter loads. */
  pageColor: string
  /** A turn the application asked for has landed, once painted, or had nowhere to go. */
  onTurnSettled?: (id: number, outcome: BookPageTurnOutcome) => void
  /**
   * Pages laid out by the content itself rather than by columns (the Book introduction: its
   * painting's page and its text's), known before its pictures and sections have loaded.
   */
  fixedPageCount?: number
  /** Hebrew: the pages read from right to left, the next one on the left. */
  rightToLeft?: boolean
  /** Room between the text and the screen's side; by default a share of the page's width. */
  edgeMargin?: number
  /** Room the text leaves on each side to the status bar floating there (reading mode). */
  sideRoom?: BookSideRoom
}) => {
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window === 'undefined' ? 0 : window.innerWidth
  )
  // Upright, one page at a time; turned on its side, two (the native page curl reads the same).
  const [pages, setPages] = useState<1 | 2>(() =>
    typeof window === 'undefined' ? 2 : pagesFor(window.innerWidth, window.innerHeight)
  )
  const [spread, setSpread] = useState(0)
  const [spreadCount, setSpreadCount] = useState(1)
  // Pages of text, the card announcing the next chapter left out
  const [pageCount, setPageCount] = useState(1)
  const opensAtEnd = useRef(false)
  const geometry = getBookGeometry(
    viewportWidth,
    creaseX ?? viewportWidth / 2,
    pages,
    edgeMargin,
    sideRoom
  )

  useEffect(() => {
    if (!enabled) return
    const update = () => {
      setViewportWidth(window.innerWidth)
      setPages(pagesFor(window.innerWidth, window.innerHeight))
    }
    window.addEventListener('resize', update)
    // The page can change width without a resize event reaching it (a sidebar folding away as
    // reading mode starts): the surface's own size says it.
    const observer = typeof ResizeObserver == 'undefined' ? undefined : new ResizeObserver(update)
    if (surfaceRef.current) observer?.observe(surfaceRef.current)
    update()
    return () => {
      window.removeEventListener('resize', update)
      observer?.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled])

  // A turn to another chapter waits, over a still copy of the spread, for it to lay out.
  const chapterTurn = useRef<
    | {
        direction: BookPageTurn['direction']
        release: () => void
        contentKey: string
        /** The application's turn that waits for this chapter. */
        turnId?: number
      }
    | undefined
  >(undefined)
  const dropChapterTurn = () => {
    chapterTurn.current?.release()
    chapterTurn.current = undefined
  }

  const spreadsOf = (element: HTMLElement) =>
    fixedPageCount
      ? Math.ceil(fixedPageCount / geometry.pages)
      : countBookSpreads(element.scrollWidth, geometry)

  // The verse to open at, entering reading mode: placed by every measure until the pages settle.
  const openAt = useRef<string | undefined>(undefined)
  const measure = useEffectEvent(() => {
    const element = containerRef.current
    if (!enabled || !element) return
    setPageCount(placeNextChapterCard(element, geometry, rightToLeft))
    const count = spreadsOf(element)
    setSpreadCount(count)
    const verse = openAt.current ? findPageVerse(element, openAt.current) : null
    if (verse) {
      const column = columnOf(verse, element, geometry, rightToLeft)
      setSpread(Math.min(count - 1, Math.max(0, Math.floor(column / geometry.pages))))
      return
    }
    setSpread(current => (opensAtEnd.current ? count - 1 : Math.min(current, count - 1)))
  })
  const openAtVerse = (verseId: string) => {
    openAt.current = verseId
    measure()
  }

  // A new chapter opens on its first spread, or on its last when the reader turned back to it,
  // placed before it shows. Without the application's curl, pages change without animation.
  // Set by a turn the application draws itself.
  const instantTurn = useRef(false)
  // Once painted: the application lifts its copy of the screen only over the spread turned to.
  const settle = (id: number | undefined, outcome: BookPageTurnOutcome) => {
    if (id === undefined || !onTurnSettled) return
    if (outcome == 'refused') return onTurnSettled(id, outcome)
    requestAnimationFrame(() => requestAnimationFrame(() => onTurnSettled(id, outcome)))
  }
  const openChapter = useEffectEvent(() => {
    const pending = chapterTurn.current
    const turned = pending && pending.contentKey != contentKey ? pending : undefined
    // Only the chapter turned back to opens at its end, never one opened some other way after.
    opensAtEnd.current = turned?.direction == 'previous'
    const element = containerRef.current
    if (enabled && element) setPageCount(placeNextChapterCard(element, geometry, rightToLeft))
    const count = enabled && element ? spreadsOf(element) : 1
    const opening = opensAtEnd.current ? count - 1 : 0
    setSpreadCount(count)
    setSpread(opening)
    if (!turned) return
    chapterTurn.current = undefined
    turned.release()
    settle(turned.turnId, 'turned')
  })
  useLayoutEffect(() => {
    openChapter()
  }, [contentKey])

  useEffect(() => {
    if (!enabled) dropChapterTurn()
    return () => dropChapterTurn()
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(measure)
    })
    // Fonts and images settle after the first paint.
    const late = setTimeout(() => {
      measure()
      opensAtEnd.current = false
      openAt.current = undefined
    }, 600)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(late)
    }
  }, [
    enabled,
    contentKey,
    layoutKey,
    viewportWidth,
    pages,
    creaseX,
    footerRoom,
    topInset,
    edgeMargin,
    sideRoom?.left,
    sideRoom?.right,
  ])

  const goToSpread = (to: number, turnId?: number) => {
    setSpread(to)
    settle(turnId, 'turned')
  }

  const turnChapter = (direction: BookPageTurn['direction'], turnId?: number) => {
    // A turn already waiting for its chapter: the reader is on its way there.
    if (chapterTurn.current) return settle(turnId, 'refused')
    const surface = surfaceRef.current
    const container = containerRef.current
    // The spread stays still until the chapter is whole: the chapter's parts arrive
    // a few frames apart (its title before its verses).
    const hold =
      surface && container
        ? holdSpread({
            surface,
            container,
            spread,
            geometry,
            pageColor,
            rightToLeft,
          })
        : { release: () => {} }
    const pending = { direction, contentKey, turnId, ...hold }
    chapterTurn.current = pending
    // A chapter that doesn't come (refused, or too slow) leaves the page as it is.
    const giveUp = () => {
      if (chapterTurn.current != pending) return
      dropChapterTurn()
      settle(turnId, 'refused')
    }
    setTimeout(giveUp, instantTurn.current ? CURLED_CHAPTER_TURN_TIMEOUT : CHAPTER_TURN_TIMEOUT)
    void onEdge(direction).then(opened => {
      if (!opened) giveUp()
    }, giveUp)
  }

  const turnPage = (direction: BookPageTurn['direction'], instant = false, turnId?: number) => {
    instantTurn.current = instant
    opensAtEnd.current = false
    if (direction == 'next') {
      if (spread < spreadCount - 1) goToSpread(spread + 1, turnId)
      else turnChapter('next', turnId)
    } else if (spread > 0) goToSpread(spread - 1, turnId)
    else turnChapter('previous', turnId)
  }
  const turn = useEffectEvent(turnPage)

  /** The spread a verse starts on, or undefined when it is not on the page. */
  const spreadOfVerse = (verse: number) => {
    const element = containerRef.current
    const target = findPageVerse(element, `verset-${verse}`)
    if (!element || !target) return undefined
    const column = columnOf(target, element, geometry, rightToLeft)
    return Math.min(spreadCount - 1, Math.max(0, Math.floor(column / geometry.pages)))
  }
  /** Shows a spread of the chapter at once (the position slider, the audio jumping ahead). */
  const showSpread = (to: number) => {
    opensAtEnd.current = false
    setSpread(Math.min(spreadCount - 1, Math.max(0, Math.round(to))))
  }

  const turnId = pageTurn?.id
  const lastTurnId = useRef(turnId)
  useEffect(() => {
    if (!enabled || !pageTurn || lastTurnId.current == turnId) return
    lastTurnId.current = turnId
    turn(pageTurn.direction, pageTurn.instant, pageTurn.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, turnId])

  if (!enabled)
    return {
      surfaceStyle: undefined,
      containerStyle: undefined,
      spread,
      spreadCount,
      pageCount,
      geometry,
      turnPage,
      openAtVerse,
      spreadOfVerse,
      showSpread,
      topInset,
    }

  // The spreads either side would show in the wider margin: only the two pages on screen show.
  const clipLeft = Math.max(0, geometry.paddingLeft - BOOK_CLIP_SLACK)
  const clipRight = Math.max(0, geometry.paddingRight - BOOK_CLIP_SLACK)
  const surfaceStyle: CSSProperties = {
    position: 'relative',
    height: '100vh',
    overflow: 'hidden',
    clipPath: `inset(0 ${clipRight}px 0 ${clipLeft}px)`,
  }
  const containerStyle: CSSProperties = {
    height: '100vh',
    maxWidth: 'none',
    margin: 0,
    paddingLeft: geometry.paddingLeft,
    paddingRight: geometry.paddingRight,
    paddingTop: BOOK_HEADER_ROOM + topInset,
    paddingBottom: footerRoom,
    columnCount: geometry.pages,
    columnGap: geometry.gap,
    columnFill: 'auto',
    transform: spreadShift(spread, geometry, rightToLeft),
  }
  return {
    surfaceStyle,
    containerStyle,
    spread,
    spreadCount,
    pageCount,
    geometry,
    turnPage,
    openAtVerse,
    spreadOfVerse,
    showSpread,
    topInset,
  }
}
