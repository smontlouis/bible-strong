/**
 * What the Bible page measures of one visit of a chapter (ADR-0128): which verses stayed a second
 * in the reading zone, and the seconds the reader was there. The page owns the observer and the
 * timer; this holds the counts, and is pure, for the tests.
 */

/** A verse covered stayed this long in the reading zone. */
export const VERSE_COVERED_SECONDS = 1
/** Without a touch, a wheel, a key or a scroll for this long, the reader is no longer reading. */
export const IDLE_AFTER_MS = 90 * 1000
/** A visit shorter than this sends nothing. */
export const MIN_VISIT_SECONDS = 5

const WORD = /\p{L}[\p{L}\p{M}'’-]*/gu

/** The words of a verse text, markup and Strong numbers left out. */
export const countVerseWords = (text: string | undefined) =>
  text ? (text.replace(/<[^>]*>/g, ' ').match(WORD)?.length ?? 0) : 0

export type ReadingVisitSummary = {
  words: number
  covered: [number, number][]
  seconds: number
}

export const createReadingMeter = (verses: { verse: number; words: number }[], now: number) => {
  const wordsByVerse = new Map(verses.map(({ verse, words }) => [verse, words]))
  const words = verses.reduce((sum, verse) => sum + verse.words, 0)
  const visible = new Set<number>()
  const secondsByVerse = new Map<number, number>()
  let seconds = 0
  let lastInteraction = now

  return {
    /** A verse entered or left the reading zone. */
    setVisible(verse: number, isVisible: boolean) {
      if (!wordsByVerse.has(verse)) return
      if (isVisible) visible.add(verse)
      else visible.delete(verse)
    },
    /** The reader touched, scrolled, or pressed a key. */
    interact(at: number) {
      lastInteraction = at
    },
    isIdle: (at: number) => at - lastInteraction > IDLE_AFTER_MS,
    /** One second passed: it counts if the reader is there and a verse is in the zone. */
    tick(at: number) {
      if (at - lastInteraction > IDLE_AFTER_MS || !visible.size) return
      seconds += 1
      visible.forEach(verse => secondsByVerse.set(verse, (secondsByVerse.get(verse) ?? 0) + 1))
    },
    /** The visit so far, or nothing if it is too short; the counts start again. */
    takeSummary(): ReadingVisitSummary | undefined {
      const covered: [number, number][] = []
      secondsByVerse.forEach((verseSeconds, verse) => {
        if (verseSeconds >= VERSE_COVERED_SECONDS) covered.push([verse, wordsByVerse.get(verse)!])
      })
      const summary = seconds >= MIN_VISIT_SECONDS ? { words, covered, seconds } : undefined
      seconds = 0
      secondsByVerse.clear()
      return summary
    },
  }
}
