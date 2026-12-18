/**
 * When a chapter is read (ADR-0128): enough of its words passed the reading zone, and the reader
 * gave it time. Visits of the last days add up, on this device. Pure, for the tests.
 */

/** Where the progress towards chapters not read yet is kept, on the device. */
export const READING_PROGRESS_STORAGE_KEY = 'reading_journal_progress_v1'

/** Share of the chapter's words that must be covered. */
export const MIN_COVERAGE = 0.8
/** Active seconds per covered word: about 300 words a minute. */
export const MIN_SECONDS_PER_WORD = 0.2
/** Visits older than this no longer add up: the chapter starts again. */
export const PROGRESS_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

/** One visit of a chapter, as the Bible page sums it up. */
export type ChapterVisit = {
  book: number
  chapter: number
  /** The words of the chapter, in the version read. */
  words: number
  /** The verses that stayed a second in the reading zone, with their words: `[verse, words]`. */
  covered: [number, number][]
  /** Active seconds of the visit, or since its last checkpoint. */
  seconds: number
  /** Part of a visit that goes on: it adds its counts, not a visit. */
  checkpoint?: true
  /**
   * Reading mode: the reader turned through the chapter's pages and stayed on its last one long
   * enough to read it. The chapter is read, whatever the counts.
   */
  finished?: true
}

/** The progress towards one chapter, kept between visits. */
export type ChapterProgress = {
  since: number
  words: number
  /** Verse → its words. */
  covered: Record<string, number>
  seconds: number
  visits: number
}

/** Chapter key → progress. */
export type ReadingProgress = Record<string, ChapterProgress>

export type ChapterMeasure = {
  words: number
  coveredWords: number
  coverage: number
  seconds: number
  visits: number
  isRead: boolean
}

export const measureChapterProgress = (progress: ChapterProgress): ChapterMeasure => {
  const coveredWords = Math.min(
    progress.words,
    Object.values(progress.covered).reduce((sum, words) => sum + words, 0)
  )
  const coverage = progress.words > 0 ? coveredWords / progress.words : 0
  return {
    words: progress.words,
    coveredWords,
    coverage,
    seconds: progress.seconds,
    visits: progress.visits,
    isRead:
      coverage >= MIN_COVERAGE &&
      coveredWords > 0 &&
      progress.seconds >= coveredWords * MIN_SECONDS_PER_WORD,
  }
}

const isFiniteCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

/** A visit as the bridge carried it, or undefined. */
export const decodeChapterVisit = (value: unknown): ChapterVisit | undefined => {
  if (!value || typeof value !== 'object') return undefined
  const { book, chapter, words, covered, seconds, finished } = value as Record<string, unknown>
  if (
    !Number.isInteger(book) ||
    !Number.isInteger(chapter) ||
    !isFiniteCount(words) ||
    !isFiniteCount(seconds) ||
    !Array.isArray(covered) ||
    !covered.every(
      entry =>
        Array.isArray(entry) &&
        entry.length === 2 &&
        Number.isInteger(entry[0]) &&
        isFiniteCount(entry[1])
    )
  )
    return undefined
  return {
    book: book as number,
    chapter: chapter as number,
    words,
    covered: covered as [number, number][],
    seconds,
    ...(finished === true && { finished: true as const }),
  }
}

/**
 * The progress once the visit is added. A chapter read leaves the progress: reading it again later
 * starts a new count, dated the day it is read again.
 */
export const addChapterVisit = (
  progress: ReadingProgress,
  key: string,
  visit: ChapterVisit,
  now: number
): { progress: ReadingProgress; measure: ChapterMeasure } => {
  const fresh = Object.fromEntries(
    Object.entries(progress).filter(([, entry]) => now - entry.since < PROGRESS_WINDOW_MS)
  )
  const previous = fresh[key]
  const covered = { ...previous?.covered }
  visit.covered.forEach(([verse, words]) => {
    covered[verse] = Math.max(covered[verse] ?? 0, words)
  })
  const next: ChapterProgress = {
    since: previous?.since ?? now,
    // The version may change between visits: the latest count of words stands.
    words: visit.words || previous?.words || 0,
    covered,
    seconds: (previous?.seconds ?? 0) + visit.seconds,
    visits: (previous?.visits ?? 0) + (visit.checkpoint ? 0 : 1),
  }
  const counted = measureChapterProgress(next)
  const measure = visit.finished ? { ...counted, isRead: true } : counted
  if (measure.isRead) delete fresh[key]
  else fresh[key] = next
  return { progress: fresh, measure }
}
