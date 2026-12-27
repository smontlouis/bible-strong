/**
 * The debug panel of the silent reading detection (ADR-0128), for who has the tools of
 * development (`devToolsAccess.ts`): its switch, and what the application tells the Bible page while it is on.
 */
import { atom, useAtom, useAtomValue } from 'jotai'
import { getDefaultStore } from 'jotai/vanilla'
import type { ReadingDebugFeed, ReadingDebugVisit } from '~features/bible/BibleDOM/readingDebug'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import { selectDevToolsEnabled, useDevToolsEnabled } from '~helpers/devToolsAccess'
import { store } from '~redux/store'
import { getChapterKey } from './journalModel'
import type { ChapterMeasure, ChapterVisit } from './readingDetection'
import { readChapterProgress } from './recordReading'

const readingDebugAtom = atomWithAsyncStorage<boolean>('readingDebug', false)
const lastVisitAtom = atom<ReadingDebugVisit | undefined>(undefined)

/** The switch of the panel, in the Dev section of « Plus ». */
export const useReadingDebugSwitch = () => useAtom(readingDebugAtom)

/** Keeps what the application made of a summary, while the panel is on. */
export const noteReadingDebugVisit = (visit: ChapterVisit, measure: ChapterMeasure) => {
  const jotai = getDefaultStore()
  if (!jotai.get(readingDebugAtom) || !selectDevToolsEnabled(store.getState())) return
  jotai.set(lastVisitAtom, {
    chapterKey: getChapterKey(visit.book, visit.chapter),
    at: Date.now(),
    seconds: visit.seconds,
    isCheckpoint: Boolean(visit.checkpoint),
    measure,
  })
}

// The stored progress moves only when a visit is recorded: it is read again with each one.
const readFeed = (
  book: number,
  chapter: number,
  lastVisit: ReadingDebugVisit | undefined
): ReadingDebugFeed => ({ stored: readChapterProgress(book, chapter), lastVisit })

/** What the Bible page needs for the panel, or nothing while it is off. */
export const useReadingDebugFeed = (book: number, chapter: number) => {
  const devTools = useDevToolsEnabled()
  const enabled = useAtomValue(readingDebugAtom)
  const lastVisit = useAtomValue(lastVisitAtom)
  return devTools && enabled ? readFeed(book, chapter, lastVisit) : undefined
}
