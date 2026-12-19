import {
  addChapterVisit,
  type ChapterMeasure,
  type ChapterProgress,
  MIN_SECONDS_PER_WORD,
  PROGRESS_WINDOW_MS,
} from '~features/reading-journal/readingDetection'
import { CHECKPOINT_SECONDS, type ReadingMeterSnapshot } from './readingMeter'

/**
 * The debug panel of the silent reading detection (ADR-0128), in development builds. Pure, and
 * free of the application's storage: the page imports it.
 */

/** A summary the application received, and what it made of it. */
export type ReadingDebugVisit = {
  chapterKey: string
  at: number
  seconds: number
  isCheckpoint: boolean
  measure: ChapterMeasure
}

/** What the application knows and the page does not. */
export type ReadingDebugFeed = {
  /** The progress kept towards the chapter shown. */
  stored?: ChapterProgress
  /** The last summary received, of any chapter. */
  lastVisit?: ReadingDebugVisit
}

/** A summary the page sent, until the application answers through the feed. */
export type ReadingDebugSent = {
  chapterKey: string
  covered: [number, number][]
  seconds: number
  /** The last summary received when this one left. */
  previousVisitAt?: number
}

/** The summary still on its way for this chapter: the stored progress does not hold it yet. */
export const getSentInFlight = (
  sent: ReadingDebugSent | undefined,
  chapterKey: string,
  feed: ReadingDebugFeed
) =>
  sent?.chapterKey === chapterKey && sent.previousVisitAt === feed.lastVisit?.at ? sent : undefined

export const getRequiredSeconds = (coveredWords: number) => coveredWords * MIN_SECONDS_PER_WORD

/**
 * The counts as they would stand if the page sent its summary now: the decision of the
 * application itself, run on the progress stored and what the page has not sent yet.
 */
export const describeReading = (
  snapshot: ReadingMeterSnapshot,
  stored: ChapterProgress | undefined,
  now: number,
  inFlight?: ReadingDebugSent
) => {
  const kept = stored && now - stored.since < PROGRESS_WINDOW_MS ? stored : undefined
  const covered = [...(inFlight?.covered ?? []), ...snapshot.covered]
  const { measure } = addChapterVisit(
    kept ? { shown: kept } : {},
    'shown',
    {
      book: 0,
      chapter: 0,
      words: snapshot.words,
      covered,
      seconds: snapshot.seconds + (inFlight?.seconds ?? 0),
    },
    now
  )
  const coveredVerses = new Set([
    ...Object.keys(kept?.covered ?? {}),
    ...covered.map(([verse]) => String(verse)),
  ])
  return {
    status:
      snapshot.idleInMs < 0
        ? ('idle' as const)
        : snapshot.visible.length
          ? ('counting' as const)
          : ('outOfZone' as const),
    idleInSeconds: Math.max(0, Math.ceil(snapshot.idleInMs / 1000)),
    coveredVerses: coveredVerses.size,
    measure,
    requiredSeconds: getRequiredSeconds(measure.coveredWords),
    nextSendInSeconds: Math.max(0, CHECKPOINT_SECONDS - snapshot.seconds),
    /** The chapter would be read, but the application does not know it yet. */
    isReadUnconfirmed: measure.isRead,
  }
}
