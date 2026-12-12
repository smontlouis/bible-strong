import { useEffect, useEffectEvent } from 'react'
import type { Verse } from '~common/types'
import { useReaderPageSignal } from './useReaderIntent'
import { countVerseWords, createReadingMeter } from './readingMeter'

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
}

const INTERACTION_EVENTS = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const

/**
 * Measures the reading of the chapter on screen, silently (ADR-0128). One IntersectionObserver
 * tells which verses are in the reading zone, a one-second timer counts while the reader is there,
 * and one summary leaves the page when the visit ends: another chapter, version or Tab, the
 * reader out of the page, or the page hidden.
 */
const ChapterReadingTracker = ({
  verses,
  book,
  chapter,
  version,
  readingLine,
  isActive,
  isDisabled,
}: ChapterReadingTrackerProps) => {
  const sendPageSignal = useReaderPageSignal()
  // The visit names its own chapter: when it ends, the props may already show the next one.
  const sendVisit = useEffectEvent(
    (visit: {
      book: number
      chapter: number
      words: number
      covered: [number, number][]
      seconds: number
    }) => {
      sendPageSignal({ kind: 'reading', ...visit })
    }
  )

  useEffect(() => {
    if (!isActive || isDisabled || !verses.length || typeof IntersectionObserver === 'undefined')
      return

    const meter = createReadingMeter(
      verses.map(verse => ({ verse: Number(verse.Verset), words: countVerseWords(verse.Texte) })),
      Date.now()
    )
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
          return
        }
        meter.tick(now)
      }, 1000)
    }
    const flush = () => {
      const summary = meter.takeSummary()
      if (summary) sendVisit({ book, chapter, ...summary })
    }
    const onInteraction = () => {
      meter.interact(Date.now())
      startTimer()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stopTimer()
        flush()
      } else onInteraction()
    }

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          const verse = Number(entry.target.id.slice('verset-'.length))
          if (Number.isFinite(verse)) meter.setVisible(verse, entry.isIntersecting)
        })
        // Verses move in or out of the zone only when the reader scrolls.
        onInteraction()
      },
      { rootMargin: `-${Math.max(0, Math.round(readingLine))}px 0px -25% 0px` }
    )
    // The verses are on the page once it has painted them.
    const frame = requestAnimationFrame(() => {
      document.querySelectorAll('[id^="verset-"]').forEach(element => observer.observe(element))
    })
    INTERACTION_EVENTS.forEach(name =>
      window.addEventListener(name, onInteraction, { passive: true, capture: true })
    )
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flush)
    startTimer()

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      stopTimer()
      INTERACTION_EVENTS.forEach(name =>
        window.removeEventListener(name, onInteraction, { capture: true })
      )
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flush)
      flush()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verses, book, chapter, version, readingLine, isActive, isDisabled])

  return null
}

export default ChapterReadingTracker
