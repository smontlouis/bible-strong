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

const LEAF_DURATION = 560
const LEAF_PERSPECTIVE = 1800
const LEAF_SHADE = 0.28

type LeafOptions = {
  surface: HTMLElement
  container: HTMLElement
  from: number
  to: number
  geometry: BookGeometry
  creaseX: number
  width: number
  pageColor: string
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
  geometry,
  creaseX,
  width,
  pageColor,
}: LeafOptions) => {
  const forward = to > from
  const clipLeft = Math.max(0, geometry.paddingLeft - BOOK_CLIP_SLACK)
  const clipRight = Math.max(0, geometry.paddingRight - BOOK_CLIP_SLACK)
  const origin = `${creaseX}px 50%`

  const face = (spread: number, side: 'left' | 'right') => {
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
          : `inset(0 ${clipRight}px 0 ${creaseX}px)`,
    })
    const copy = container.cloneNode(true) as HTMLElement
    copy.style.transition = 'none'
    copy.style.animation = 'none'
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

  // The half the leaf leaves from shows the old spread until the leaf comes down over it.
  const cover = face(from, forward ? 'left' : 'right')
  cover.element.style.zIndex = '2'
  const front = face(from, forward ? 'right' : 'left')
  const back = face(to, forward ? 'left' : 'right')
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
  pageColor,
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
  /** The page's ground, under the leaf's copies of the text. */
  pageColor: string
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

  const finishLeaf = useRef<(() => void) | undefined>(undefined)
  const goToSpread = (to: number) => {
    finishLeaf.current?.()
    finishLeaf.current = undefined
    const surface = surfaceRef.current
    const container = containerRef.current
    const reducesMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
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
  }

  const turn = useEffectEvent((direction: BookPageTurn['direction']) => {
    opensAtEnd.current = false
    if (direction == 'next') {
      if (spread < spreadCount - 1) goToSpread(spread + 1)
      else onEdge('next')
    } else if (spread > 0) goToSpread(spread - 1)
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
    paddingBottom: Math.max(BOOK_FOOTER_ROOM, footerRoom),
    columnCount: 2,
    columnGap: BOOK_GUTTER,
    columnFill: 'auto',
    transform: `translateX(${-spread * geometry.stride}px)`,
  }
  return { surfaceStyle, containerStyle, spread, spreadCount }
}
