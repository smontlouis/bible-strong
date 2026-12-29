import { useEffect, useEffectEvent, useState, type RefObject } from 'react'
import type { Verse } from '~common/types'
import { findPageVerses } from './biblePage'
import { getDOMScrollTarget, getDOMViewportHeight, getDOMViewportTop } from './domScroll'
import { useReaderPageSignal } from './useReaderIntent'
import type { ReadingDebugFeed, ReadingDebugSent } from './readingDebug'
import ReadingDebugPanel from './ReadingDebugPanel'
import {
  CHECKPOINT_SECONDS,
  countVerseWords,
  createReadingMeter,
  type ReadingMeterSnapshot,
} from './readingMeter'

type ChapterReadingTrackerProps = {
  verses: Verse[]
  book: number
  chapter: number
  version: string
  /** The bottom of the header: the reading zone starts under it. */
  readingLine: number
  /** The application lets the page measure: reader in front, application active. */
  isActive: boolean
  /** A passage shown for itself, or verses being picked: no whole chapter to read. */
  isDisabled: boolean
  /** The page the verses are on: the web can show two readers at once. */
  containerRef?: RefObject<HTMLElement | null>
  /** Dev tools: draws the counts over the page, without changing them. */
  debug?: ReadingDebugFeed
}

const INTERACTION_EVENTS = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const

/**
 * Measures the reading of the chapter on screen, silently (ADR-0128). One IntersectionObserver
 * tells which verses are in the reading zone, a one-second timer counts while the reader is there,
 * and a summary leaves the page when the visit ends (another chapter, version or Tab, the reader
 * out of the page, the page hidden) and after each 30 seconds of reading, since a Tab's page can
 * be destroyed with its bridge before the end of the visit reaches the application.
 */
const ChapterReadingTracker = ({
  verses,
  book,
  chapter,
  version,
  readingLine,
  isActive,
  isDisabled,
  containerRef,
  debug,
}: ChapterReadingTrackerProps) => {
  const sendPageSignal = useReaderPageSignal()
  const [debugSent, setDebugSent] = useState<ReadingDebugSent>()
  // The visit names its own chapter: when it ends, the props may already show the next one.
  const sendVisit = useEffectEvent(
    (visit: {
      book: number
      chapter: number
      words: number
      covered: [number, number][]
      seconds: number
      checkpoint?: true
    }) => {
      sendPageSignal({ kind: 'reading', ...visit })
      if (!debug) return
      setDebugSent({
        chapterKey: `${visit.book}-${visit.chapter}`,
        covered: visit.covered,
        seconds: visit.seconds,
        previousVisitAt: debug.lastVisit?.at,
      })
    }
  )

  const [debugFrame, setDebugFrame] = useState<{ snapshot: ReadingMeterSnapshot; at: number }>()
  // Read at each call: switching the debug panel never restarts a visit.
  const publishDebug = useEffectEvent((meter: ReturnType<typeof createReadingMeter>) => {
    if (!debug) return
    const at = Date.now()
    setDebugFrame({ snapshot: meter.snapshot(at), at })
  })

  useEffect(() => {
    if (!isActive || isDisabled || !verses.length || typeof IntersectionObserver === 'undefined')
      return

    const meter = createReadingMeter(
      verses.map(verse => ({ verse: Number(verse.Verset), words: countVerseWords(verse.Texte) })),
      Date.now()
    )
    const flush = (isCheckpoint = false) => {
      const summary = meter.takeSummary()
      if (summary)
        sendVisit({ book, chapter, ...summary, ...(isCheckpoint && { checkpoint: true }) })
    }
    const onPageHide = () => flush()
    let timer: ReturnType<typeof setInterval> | undefined
    const stopTimer = () => {
      if (timer !== undefined) clearInterval(timer)
      timer = undefined
    }
    const startTimer = () => {
      if (timer !== undefined || document.visibilityState === 'hidden') return
      timer = setInterval(() => {
        const now = Date.now()
        if (meter.isIdle(now)) {
          stopTimer()
          publishDebug(meter)
          return
        }
        meter.tick(now)
        if (meter.pendingSeconds() >= CHECKPOINT_SECONDS) flush(true)
        publishDebug(meter)
      }, 1000)
    }
    const onInteraction = () => {
      meter.interact(Date.now())
      startTimer()
      publishDebug(meter)
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stopTimer()
        flush()
      } else onInteraction()
    }

    // On the web a Tab may stand above another one: the zone is taken in its part of the window.
    const scroller = getDOMScrollTarget(containerRef?.current ?? null)
    const top = getDOMViewportTop(scroller)
    const height = getDOMViewportHeight(scroller)
    const zoneTop = Math.max(0, Math.round(top + readingLine))
    const zoneBottom =
      scroller === window ? '25%' : `${Math.round(window.innerHeight - top - height * 0.75)}px`
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          const verse = Number(entry.target.id.slice('verset-'.length))
          if (Number.isFinite(verse)) meter.setVisible(verse, entry.isIntersecting)
        })
        // Verses move in or out of the zone only when the reader scrolls.
        onInteraction()
      },
      { rootMargin: `-${zoneTop}px 0px -${zoneBottom} 0px` }
    )
    // The verses are on the page once it has painted them.
    const frame = requestAnimationFrame(() => {
      findPageVerses(containerRef?.current).forEach(element => observer.observe(element))
    })
    INTERACTION_EVENTS.forEach(name =>
      window.addEventListener(name, onInteraction, { passive: true, capture: true })
    )
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', onPageHide)
    startTimer()

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      stopTimer()
      INTERACTION_EVENTS.forEach(name =>
        window.removeEventListener(name, onInteraction, { capture: true })
      )
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', onPageHide)
      // A Tab's page can be torn down with its bridge first (a new Bible Tab on iOS): the tail of
      // the visit, under 30 s since the last checkpoint, is then lost, without an error.
      try {
        flush()
      } catch {
        // The bridge is gone.
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verses, book, chapter, version, readingLine, isActive, isDisabled])

  if (!debug) return null
  return (
    <ReadingDebugPanel
      chapterKey={`${book}-${chapter}`}
      frame={isActive && !isDisabled ? debugFrame : undefined}
      feed={debug}
      sent={debugSent}
      readingLine={readingLine}
    />
  )
}

export default ChapterReadingTracker
