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
/**
 * A long visit sends what it holds every this many seconds of reading: the page of a Tab can be
 * destroyed with its bridge before it says goodbye, and a chapter read is dated when it is read.
 */
export const CHECKPOINT_SECONDS = 30

const WORD = /\p{L}[\p{L}\p{M}'’-]*/gu

/** The words of a verse text, markup and Strong numbers left out. */
export const countVerseWords = (text: string | undefined) =>
  text ? (text.replace(/<[^>]*>/g, ' ').match(WORD)?.length ?? 0) : 0

export type ReadingVisitSummary = {
  words: number
  covered: [number, number][]
  seconds: number
}

/** Where the count of a visit stands, for the debug panel of development builds. */
export type ReadingMeterSnapshot = {
  words: number
  verseCount: number
  /** The verses in the reading zone now, in order. */
  visible: number[]
  /** Counted since the last summary, as `takeSummary` would send it. */
  covered: [number, number][]
  seconds: number
  /** Active seconds since the visit began, summaries sent included. */
  visitSeconds: number
  /** Before the reader counts as idle; negative once they are. */
  idleInMs: number
}

export const createReadingMeter = (verses: { verse: number; words: number }[], now: number) => {
  const wordsByVerse = new Map(verses.map(({ verse, words }) => [verse, words]))
  const words = verses.reduce((sum, verse) => sum + verse.words, 0)
  const visible = new Set<number>()
  const secondsByVerse = new Map<number, number>()
  let seconds = 0
  let visitSeconds = 0
  let lastInteraction = now
  let hasSent = false
  const listCovered = () => {
    const covered: [number, number][] = []
    secondsByVerse.forEach((verseSeconds, verse) => {
      if (verseSeconds >= VERSE_COVERED_SECONDS) covered.push([verse, wordsByVerse.get(verse)!])
    })
    return covered
  }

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
    /** Seconds counted since the last summary. */
    pendingSeconds: () => seconds,
    /** One second passed: it counts if the reader is there and a verse is in the zone. */
    tick(at: number) {
      if (at - lastInteraction > IDLE_AFTER_MS || !visible.size) return
      seconds += 1
      visitSeconds += 1
      visible.forEach(verse => secondsByVerse.set(verse, (secondsByVerse.get(verse) ?? 0) + 1))
    },
    /**
     * What was counted since the last summary, or nothing if a visit is too short to tell; the
     * counts start again. A verse still in the zone keeps the seconds it has not yet made count.
     */
    takeSummary(): ReadingVisitSummary | undefined {
      const covered = listCovered()
      const isWorthSending = hasSent ? seconds > 0 : seconds >= MIN_VISIT_SECONDS
      const summary = isWorthSending ? { words, covered, seconds } : undefined
      if (summary) hasSent = true
      seconds = 0
      covered.forEach(([verse]) => secondsByVerse.delete(verse))
      return summary
    },
    /** Reads the counts without touching them. */
    snapshot: (at: number): ReadingMeterSnapshot => ({
      words,
      verseCount: wordsByVerse.size,
      visible: [...visible].sort((a, b) => a - b),
      covered: listCovered(),
      seconds,
      visitSeconds,
      idleInMs: IDLE_AFTER_MS - (at - lastInteraction),
    }),
  }
}
