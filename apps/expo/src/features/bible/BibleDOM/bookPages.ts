import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'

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
   * The application draws the turn itself (the iOS page curl, over a copy of the screen): the page
   * moves at once, without its leaf, and says when it has (`onTurnSettled`).
   */
  instant?: boolean
}

/** How a turn asked by the application ended: on another spread, or nowhere to go. */
export type BookPageTurnOutcome = 'turned' | 'refused'

/** Gutter between two columns: the fold runs down its middle. */
export const BOOK_GUTTER = 56
const BOOK_EDGE_MARGIN = 24
/** Room kept under the text for the page number and the home bar (reading mode has no footer). */
export const BOOK_FOOTER_ROOM = 52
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

/** A lone page keeps a line a reader takes in at a glance, however wide the screen. */
const BOOK_SINGLE_COLUMN_MAX = 620

/**
 * Two columns of the same width, the gutter centred on the fold (`creaseX`, from the page's left
 * edge). A fold off the page's middle (a camera column on one side) leaves a wider margin on the
 * other side. Upright, one page fills the screen, centred, and the next one lies a screen further.
 */
export const getBookGeometry = (width: number, creaseX: number, pages: 1 | 2 = 2): BookGeometry => {
  if (pages == 1) {
    const columnWidth = Math.max(
      120,
      Math.min(BOOK_SINGLE_COLUMN_MAX, width - 2 * BOOK_EDGE_MARGIN)
    )
    const margin = Math.max(0, (width - columnWidth) / 2)
    return {
      pages,
      columnWidth,
      gap: 2 * margin,
      paddingLeft: margin,
      paddingRight: margin,
      stride: columnWidth + 2 * margin,
    }
  }
  const half = BOOK_GUTTER / 2
  const columnWidth = Math.max(
    120,
    Math.min(creaseX - half - BOOK_EDGE_MARGIN, width - BOOK_EDGE_MARGIN - creaseX - half)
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

/** The column (page) of the chapter an element starts on. */
const columnOf = (element: Element, container: HTMLElement, geometry: BookGeometry) =>
  Math.round(
    (element.getBoundingClientRect().left -
      container.getBoundingClientRect().left -
      geometry.paddingLeft) /
      (geometry.columnWidth + geometry.gap)
  )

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
const placeNextChapterCard = (container: HTMLElement, geometry: BookGeometry) => {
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
  const column = columnOf(card, container, geometry)
  if (column % 2 == 0) card.style.display = 'none'
  return column % 2 == 0 ? columns() : columns() - 1
}

const LEAF_DURATION = 560
const LEAF_PERSPECTIVE = 1800
const LEAF_SHADE = 0.28
/** How long a still spread waits for the next chapter before giving up on the leaf. */
const CHAPTER_TURN_TIMEOUT = 2500
// Under the application's curl the wait is shown (a spinner under the finger): it may last longer.
const CURLED_CHAPTER_TURN_TIMEOUT = 10000

type LeafOptions = {
  surface: HTMLElement
  container: HTMLElement
  from: number
  to: number
  geometry: BookGeometry
  creaseX: number
  width: number
  pageColor: string
  /** The way the leaf turns, when the spreads alone don't say it (from one chapter to the next). */
  forward?: boolean
  /** A still copy of the chapter turned from, when the page underneath already shows the next. */
  previous?: HTMLElement
}

type FaceOptions = Pick<LeafOptions, 'geometry' | 'creaseX' | 'width' | 'pageColor'>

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

/** One half of a spread (or both), on the page's ground, from a still copy of the text. */
const makeFace = (
  text: HTMLElement,
  spread: number,
  side: 'left' | 'right' | 'both',
  { geometry, creaseX, width, pageColor }: FaceOptions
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
    backfaceVisibility: 'hidden',
    webkitBackfaceVisibility: 'hidden',
    clipPath:
      side == 'left'
        ? `inset(0 ${width - creaseX}px 0 ${clipLeft}px)`
        : side == 'right'
          ? `inset(0 ${clipRight}px 0 ${creaseX}px)`
          : `inset(0 ${clipRight}px 0 ${clipLeft}px)`,
  })
  const copy = text.cloneNode(true) as HTMLElement
  copy.style.transform = `translateX(${-spread * geometry.stride}px)`
  element.appendChild(copy)
  // The light on the leaf: darker by the fold as it lifts.
  const shade = document.createElement('div')
  Object.assign(shade.style, {
    position: 'absolute',
    inset: '0',
    opacity: '0',
    // Darkest along the fold, where the paper bends.
    background:
      side == 'left'
        ? `linear-gradient(to right, rgba(0,0,0,0) ${creaseX * 0.4}px, rgba(0,0,0,0.9) ${creaseX}px)`
        : `linear-gradient(to right, rgba(0,0,0,0.9) ${creaseX}px, rgba(0,0,0,0) ${creaseX + (width - creaseX) * 0.6}px)`,
  })
  element.appendChild(shade)
  return { element, shade }
}

/**
 * Keeps the spread on screen still while the next chapter loads under it: returns the still copy
 * of the chapter, for the leaf that turns once the next one is laid out, and the call that lifts
 * the hold.
 */
export const holdSpread = ({
  surface,
  container,
  spread,
  ...options
}: FaceOptions & { surface: HTMLElement; container: HTMLElement; spread: number }) => {
  const text = copyText(container)
  const hold = makeFace(text, spread, 'both', options)
  hold.element.style.zIndex = '4'
  surface.append(hold.element)
  return { text, release: () => hold.element.remove() }
}

/**
 * Turns a leaf of the book over the fold. The page underneath already shows the spread turned to;
 * a still copy of the text (cloned, not captured: a page cannot picture itself quickly) gives the
 * leaf its two faces, and covers the half the leaf has not reached yet.
 */
export const turnLeaf = ({
  surface,
  container,
  from,
  to,
  forward = to > from,
  previous,
  ...options
}: LeafOptions) => {
  const origin = `${options.creaseX}px 50%`
  const current = copyText(container)
  const before = previous ?? current
  const face = (text: HTMLElement, spread: number, side: 'left' | 'right') =>
    makeFace(text, spread, side, options)

  // The half the leaf leaves from shows the old spread until the leaf comes down over it.
  const cover = face(before, from, forward ? 'left' : 'right')
  cover.element.style.zIndex = '2'
  const front = face(before, from, forward ? 'right' : 'left')
  const back = face(current, to, forward ? 'left' : 'right')
  back.element.style.transformOrigin = origin
  back.element.style.transform = 'rotateY(180deg)'

  const leaf = document.createElement('div')
  leaf.setAttribute('aria-hidden', 'true')
  Object.assign(leaf.style, {
    position: 'absolute',
    inset: '0',
    zIndex: '3',
    pointerEvents: 'none',
    transformStyle: 'preserve-3d',
    webkitTransformStyle: 'preserve-3d',
    transformOrigin: origin,
  })
  leaf.append(front.element, back.element)
  surface.append(cover.element, leaf)

  const angle = forward ? -180 : 180
  const timing = { duration: LEAF_DURATION, easing: 'cubic-bezier(0.3, 0.1, 0.25, 1)' }
  const animations = [
    leaf.animate(
      [
        { transform: `perspective(${LEAF_PERSPECTIVE}px) rotateY(0deg)` },
        { transform: `perspective(${LEAF_PERSPECTIVE}px) rotateY(${angle}deg)` },
      ],
      timing
    ),
    front.shade.animate(
      [{ opacity: 0 }, { opacity: LEAF_SHADE, offset: 0.5 }, { opacity: LEAF_SHADE }],
      timing
    ),
    back.shade.animate(
      [{ opacity: LEAF_SHADE }, { opacity: LEAF_SHADE, offset: 0.5 }, { opacity: 0 }],
      timing
    ),
    // The page under the leaf darkens as the leaf comes over it.
    cover.shade.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: LEAF_SHADE * 0.6 }],
      timing
    ),
  ]
  const remove = () => {
    cover.element.remove()
    leaf.remove()
  }
  animations[0]!.finished.then(remove, remove)
  return () => animations.forEach(animation => animation.finish())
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
  /** The page's ground, under the leaf's copies of the text. */
  pageColor: string
  /** A turn the application asked for has landed, once painted, or had nowhere to go. */
  onTurnSettled?: (id: number, outcome: BookPageTurnOutcome) => void
  /**
   * Pages laid out by the content itself rather than by columns (the Book introduction: its
   * painting's page and its text's), known before its pictures and sections have loaded.
   */
  fixedPageCount?: number
}) => {
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window === 'undefined' ? 0 : window.innerWidth
  )
  // Upright, one page at a time; turned on its side, two (the native page curl reads the same).
  const [pages, setPages] = useState<1 | 2>(() =>
    typeof window === 'undefined' || window.innerWidth > window.innerHeight ? 2 : 1
  )
  const [spread, setSpread] = useState(0)
  const [spreadCount, setSpreadCount] = useState(1)
  // Pages of text, the card announcing the next chapter left out
  const [pageCount, setPageCount] = useState(1)
  const finishLeaf = useRef<(() => void) | undefined>(undefined)
  const opensAtEnd = useRef(false)
  const geometry = getBookGeometry(viewportWidth, creaseX ?? viewportWidth / 2, pages)

  useEffect(() => {
    if (!enabled) return
    const update = () => {
      setViewportWidth(window.innerWidth)
      setPages(window.innerWidth > window.innerHeight ? 2 : 1)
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

  // A leaf turning to another chapter waits, over a still copy of the spread, for it to lay out.
  const chapterTurn = useRef<
    | {
        direction: BookPageTurn['direction']
        from: number
        /** The still copy of the spread turned from, when a leaf turns. */
        text?: HTMLElement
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
    setPageCount(placeNextChapterCard(element, geometry))
    const count = spreadsOf(element)
    setSpreadCount(count)
    const verse = openAt.current ? document.getElementById(openAt.current) : null
    if (verse) {
      const column = columnOf(verse, element, geometry)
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
  // placed before it shows; a leaf turned from the chapter before comes over it.
  // Set by a turn the application draws itself: no leaf of the page's own.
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
    if (enabled && element) setPageCount(placeNextChapterCard(element, geometry))
    const count = enabled && element ? spreadsOf(element) : 1
    const opening = opensAtEnd.current ? count - 1 : 0
    setSpreadCount(count)
    setSpread(opening)
    if (!turned) return
    chapterTurn.current = undefined
    const surface = surfaceRef.current
    const reducesMotion =
      instantTurn.current ||
      geometry.pages == 1 ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (enabled && surface && element && turned.text && !reducesMotion) {
      finishLeaf.current?.()
      finishLeaf.current = turnLeaf({
        surface,
        container: element,
        from: turned.from,
        to: opening,
        forward: turned.direction == 'next',
        previous: turned.text,
        geometry,
        creaseX: creaseX ?? viewportWidth / 2,
        width: viewportWidth,
        pageColor,
      })
    }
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
  }, [enabled, contentKey, layoutKey, viewportWidth, pages, creaseX, footerRoom, topInset])

  const goToSpread = (to: number, turnId?: number) => {
    finishLeaf.current?.()
    finishLeaf.current = undefined
    const surface = surfaceRef.current
    const container = containerRef.current
    // A lone page has no fold for the leaf to turn over.
    const reducesMotion =
      instantTurn.current ||
      geometry.pages == 1 ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (surface && container && !reducesMotion) {
      // Copies taken before the page moves under them.
      finishLeaf.current = turnLeaf({
        surface,
        container,
        from: spread,
        to,
        geometry,
        creaseX: creaseX ?? viewportWidth / 2,
        width: viewportWidth,
        pageColor,
      })
    }
    setSpread(to)
    settle(turnId, 'turned')
  }

  const turnChapter = (direction: BookPageTurn['direction'], turnId?: number) => {
    // A turn already waiting for its chapter: the reader is on its way there.
    if (chapterTurn.current) return settle(turnId, 'refused')
    const surface = surfaceRef.current
    const container = containerRef.current
    finishLeaf.current?.()
    finishLeaf.current = undefined
    // The spread stays still until the chapter is whole, leaf or not: the chapter's parts arrive
    // a few frames apart (its title before its verses).
    const hold =
      surface && container
        ? holdSpread({
            surface,
            container,
            spread,
            geometry,
            creaseX: creaseX ?? viewportWidth / 2,
            width: viewportWidth,
            pageColor,
          })
        : { text: undefined, release: () => {} }
    const pending = { direction, from: spread, contentKey, turnId, ...hold }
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
    paddingBottom: Math.max(BOOK_FOOTER_ROOM, footerRoom),
    columnCount: geometry.pages,
    columnGap: geometry.gap,
    columnFill: 'auto',
    transform: `translateX(${-spread * geometry.stride}px)`,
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
    topInset,
  }
}
