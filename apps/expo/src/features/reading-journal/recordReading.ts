import { getDefaultStore } from 'jotai/vanilla'
import { bibleAudioProgressAtom, bibleAudioStateAtom } from '~features/bible-audio/atoms'
import { trackAnalyticsEvent } from '~helpers/analytics'
import { storage } from '~helpers/storage'
import { recordActivity } from '~redux/modules/activity'
import { store } from '~redux/store'
import { withChapterCelebration } from '~features/journey/realCelebrations'
import { createAudioReadingTracker } from './audioReading'
import { type ActivityKind, getChapterKey, getJournalDate } from './journalModel'
import {
  addChapterVisit,
  type ChapterMeasure,
  type ChapterVisit,
  READING_PROGRESS_STORAGE_KEY,
  type ReadingProgress,
} from './readingDetection'

// The progress towards chapters not read yet stays on the device: a small JSON value, written once
// per visit of a chapter (ADR-0128). Logging out removes it (`resetUserAtomsAtom`).
const PROGRESS_STORAGE_KEY = READING_PROGRESS_STORAGE_KEY

const readProgress = (): ReadingProgress => {
  try {
    const value = storage.getString(PROGRESS_STORAGE_KEY)
    const parsed: unknown = value ? JSON.parse(value) : {}
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as ReadingProgress)
      : {}
  } catch {
    return {}
  }
}

const writeProgress = (progress: ReadingProgress) => {
  if (Object.keys(progress).length) storage.set(PROGRESS_STORAGE_KEY, JSON.stringify(progress))
  else storage.remove(PROGRESS_STORAGE_KEY)
}

/** Marks today in the journal, and the chapter or the plan the entry names. */
export const recordJournalEntry = (
  kind: ActivityKind,
  details: { chapter?: string; completedPlanId?: string } = {}
) => {
  const record = () =>
    store.dispatch(recordActivity({ date: getJournalDate(new Date()), kind, ...details }))
  // A chapter read or heard may light the lamp or reach a level, said at its foot.
  if (details.chapter) withChapterCelebration(store.getState, details.chapter, record)
  else record()
}

/** The progress kept towards a chapter not read yet. */
export const readChapterProgress = (book: number, chapter: number) =>
  readProgress()[getChapterKey(book, chapter)]

/** A visit of a chapter on the Bible page: added to its progress, journaled once read. */
export const recordChapterVisit = (visit: ChapterVisit): ChapterMeasure => {
  const key = getChapterKey(visit.book, visit.chapter)
  const now = Date.now()
  const { progress, measure } = addChapterVisit(readProgress(), key, visit, now)
  writeProgress(progress)
  if (measure.isRead) recordJournalEntry('read', { chapter: key })
  // A checkpoint of a visit that goes on is measured with the visit, unless it made the chapter read.
  if (visit.checkpoint && !measure.isRead) return measure
  // The measures that will fix the thresholds: no book, chapter, version or text (ADR-0123).
  void trackAnalyticsEvent('chapter_reading_measured', {
    words: measure.words,
    coverage: Math.round(measure.coverage * 100),
    seconds: Math.round(measure.seconds),
    visit_seconds: Math.round(visit.seconds),
    visits: measure.visits,
    read: measure.isRead,
  })
  return measure
}

let watchingAudio = false

/** Follows the Bible audio player for the whole life of the app, once: a chapter heard is read. */
export const watchAudioReading = () => {
  if (watchingAudio) return
  watchingAudio = true
  const jotai = getDefaultStore()
  const track = createAudioReadingTracker(({ book, chapter }) =>
    recordJournalEntry('audio', { chapter: getChapterKey(book, chapter) })
  )
  const update = () => {
    const { passage, status } = jotai.get(bibleAudioStateAtom)
    track(
      passage ? { book: passage.book.Numero, chapter: passage.chapter } : null,
      status,
      jotai.get(bibleAudioProgressAtom)
    )
  }
  jotai.sub(bibleAudioStateAtom, update)
  jotai.sub(bibleAudioProgressAtom, update)
}
