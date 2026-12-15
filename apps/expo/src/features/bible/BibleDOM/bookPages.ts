import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'

/**
 * Book reading: a foldable half open and held like a book shows the chapter two pages at a time,
 * one on each side of the fold. CSS columns cut the chapter into pages of the screen's height; the
 * gutter between the two pages on screen sits on the fold. Turning a page slides the columns by a
 * spread; past the last spread the reader moves on to the next chapter.
 */
export type BookPageTurn = { direction: 'next' | 'previous'; id: number }

declare global {
  interface Window {
    /** The previous chapter opens on its last spread (set before the reader turns back to it). */
    bookOpensAtEnd?: boolean
  }
}

/** Gutter between two columns: the fold runs down its middle. */
export const BOOK_GUTTER = 56
const BOOK_EDGE_MARGIN = 24
/** Room kept under the text for the reader's footer (chapter arrows, audio) and the home bar. */
export const BOOK_FOOTER_ROOM = 110
const SWIPE_MIN_DISTANCE = 50
/** Room a selected or highlighted word may take past its column. */
const BOOK_CLIP_SLACK = 8

export type BookGeometry = {
  columnWidth: number
  paddingLeft: number
  paddingRight: number
  /** Horizontal distance from one spread to the next. */
  stride: number
}

/**
 * Two columns of the same width, the gutter centred on the fold (`creaseX`, from the page's left
 * edge). A fold off the page's middle (a camera column on one side) leaves a wider margin on the
 * other side.
 */
export const getBookGeometry = (width: number, creaseX: number): BookGeometry => {
  const half = BOOK_GUTTER / 2
  const columnWidth = Math.max(
    120,
    Math.min(creaseX - half - BOOK_EDGE_MARGIN, width - BOOK_EDGE_MARGIN - creaseX - half)
  )
  return {
    columnWidth,
    paddingLeft: Math.max(0, creaseX - half - columnWidth),
    paddingRight: Math.max(0, width - (creaseX + half + columnWidth)),
    stride: 2 * (columnWidth + BOOK_GUTTER),
  }
}

/** Spreads of a column box whose overflow columns run to `scrollWidth`. */
export const countBookSpreads = (scrollWidth: number, geometry: BookGeometry) => {
  const columns = Math.max(
    1,
    Math.round(
      (scrollWidth - geometry.paddingLeft + BOOK_GUTTER) / (geometry.columnWidth + BOOK_GUTTER)
    )
  )
  return Math.ceil(columns / 2)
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
  /** Past the first or the last spread: the reader turns to the adjacent chapter. */
  onEdge: (direction: BookPageTurn['direction']) => void
  /** Room under the text when the audio player floats there (at least the footer's). */
  footerRoom?: number
}) => {
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window === 'undefined' ? 0 : window.innerWidth
  )
  const [spread, setSpread] = useState(0)
  const [spreadCount, setSpreadCount] = useState(1)
  const opensAtEnd = useRef(false)
  const geometry = getBookGeometry(viewportWidth, creaseX ?? viewportWidth / 2)

  useEffect(() => {
    if (!enabled) return
    const update = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', update)
    update()
    return () => window.removeEventListener('resize', update)
  }, [enabled])

  // A new chapter opens on its first spread, or on its last when the reader turned back to it.
  useLayoutEffect(() => {
    opensAtEnd.current = Boolean(window.bookOpensAtEnd)
    window.bookOpensAtEnd = false
    setSpread(0)
  }, [contentKey])

  const measure = useEffectEvent(() => {
    const element = containerRef.current
    if (!enabled || !element) return
    const count = countBookSpreads(element.scrollWidth, geometry)
    setSpreadCount(count)
    setSpread(current => (opensAtEnd.current ? count - 1 : Math.min(current, count - 1)))
  })

  useEffect(() => {
    if (!enabled) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(measure)
    })
    // Fonts and images settle after the first paint.
    const late = setTimeout(() => {
      measure()
      opensAtEnd.current = false
    }, 600)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(late)
    }
  }, [enabled, contentKey, layoutKey, viewportWidth, creaseX, footerRoom])

  const turn = useEffectEvent((direction: BookPageTurn['direction']) => {
    opensAtEnd.current = false
    if (direction == 'next') {
      if (spread < spreadCount - 1) setSpread(spread + 1)
      else onEdge('next')
    } else if (spread > 0) setSpread(spread - 1)
    else onEdge('previous')
  })

  const turnId = pageTurn?.id
  const lastTurnId = useRef(turnId)
  useEffect(() => {
    if (!enabled || !pageTurn || lastTurnId.current == turnId) return
    lastTurnId.current = turnId
    turn(pageTurn.direction)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, turnId])

  // A sideways swipe turns the page.
  useEffect(() => {
    const surface = surfaceRef.current
    if (!enabled || !surface) return
    let start: { x: number; y: number } | undefined
    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0]
      start =
        event.touches.length == 1 && touch ? { x: touch.clientX, y: touch.clientY } : undefined
    }
    const onEnd = (event: TouchEvent) => {
      const touch = event.changedTouches[0]
      if (!start || !touch) return
      const dx = touch.clientX - start.x
      const dy = touch.clientY - start.y
      start = undefined
      if (Math.abs(dx) < SWIPE_MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return
      if (window.getSelection()?.toString()) return
      turn(dx < 0 ? 'next' : 'previous')
    }
    surface.addEventListener('touchstart', onStart, { passive: true })
    surface.addEventListener('touchend', onEnd, { passive: true })
    return () => {
      surface.removeEventListener('touchstart', onStart)
      surface.removeEventListener('touchend', onEnd)
    }
  }, [enabled, surfaceRef])

  if (!enabled) return { surfaceStyle: undefined, containerStyle: undefined, spread, spreadCount }

  // The spreads either side would show in the wider margin: only the two pages on screen show.
  const clipLeft = Math.max(0, geometry.paddingLeft - BOOK_CLIP_SLACK)
  const clipRight = Math.max(0, geometry.paddingRight - BOOK_CLIP_SLACK)
  const surfaceStyle: CSSProperties = {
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
    paddingBottom: Math.max(BOOK_FOOTER_ROOM, footerRoom),
    columnCount: 2,
    columnGap: BOOK_GUTTER,
    columnFill: 'auto',
    transform: `translateX(${-spread * geometry.stride}px)`,
    transition: 'transform 280ms ease',
  }
  return { surfaceStyle, containerStyle, spread, spreadCount }
}
