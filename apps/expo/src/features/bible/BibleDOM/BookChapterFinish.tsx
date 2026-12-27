import { useEffect, useEffectEvent, useMemo, useRef } from 'react'
import type { Verse } from '~common/types'
import { useReaderPageSignal } from './useReaderIntent'
import { countVerseWords, isBookChapterFinished } from './readingMeter'

/**
 * Reading mode: a chapter is read once the reader has turned through most of its pages and stayed
 * on the last one a third of the time its words take (readingMeter). The reading journal takes it
 * as read at once (ADR-0128); the scroll's own measure goes on alongside.
 */
export default function BookChapterFinish({
  isActive,
  verses,
  book,
  chapter,
  spread,
  spreadCount,
}: {
  /** Reading mode's pages on screen, with the application active and the reader in front. */
  isActive: boolean
  verses: Verse[]
  book: number
  chapter: number
  spread: number
  spreadCount: number
}) {
  const sendPageSignal = useReaderPageSignal()
  const chapterWords = useMemo(
    () => verses.reduce((sum, verse) => sum + countVerseWords(verse.Texte), 0),
    [verses]
  )
  const visit = useRef({ key: '', seen: new Set<number>(), lastSeconds: 0, sent: false })
  const key = `${book}:${chapter}`
  if (visit.current.key !== key)
    visit.current = { key, seen: new Set(), lastSeconds: 0, sent: false }
  if (isActive) visit.current.seen.add(spread)

  const onLastSpread = isActive && spreadCount > 0 && spread === spreadCount - 1
  const tick = useEffectEvent(() => {
    const current = visit.current
    if (current.sent || document.visibilityState === 'hidden') return
    current.lastSeconds += 1
    if (
      isBookChapterFinished({
        chapterWords,
        spreadCount,
        seenSpreads: current.seen.size,
        lastSpreadSeconds: current.lastSeconds,
      })
    ) {
      current.sent = true
      sendPageSignal({
        kind: 'reading',
        book,
        chapter,
        words: chapterWords,
        covered: [],
        seconds: 0,
        finished: true,
      })
    }
  })
  useEffect(() => {
    if (!onLastSpread) return
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [onLastSpread, key])

  return null
}
