import { atom } from 'jotai/vanilla'
import type { RefObject } from 'react'
import type { View } from 'react-native'
import type { BookPageTurn } from './BibleDOM/bookPages'

/**
 * In book reading (a foldable half open, held like a book), the footer's arrows turn the page of
 * the tab's reader instead of the chapter; the page moves on to the chapter past its last spread.
 */
export const bookPageTurnAtom = atom<(BookPageTurn & { tabId: string }) | null>(null)

/** Whether the tab's chapter shows as pages the application may turn (reading mode). */
export const bookPagingAtom = atom<{ tabId: string; paging: boolean } | null>(null)

/** A swipe over the reading mode's text asks the page curl for a turn, played on its own. */
export const bookCurlRequestAtom = atom<{
  tabId: string
  direction: BookPageTurn['direction']
  id: number
} | null>(null)

/** How the last turn the application asked for ended (`BookPageTurn.instant`). */
export const bookPageTurnOutcomeAtom = atom<{
  tabId: string
  id: number
  outcome: 'turned' | 'refused'
} | null>(null)

const readerFrames = new Map<string, RefObject<View | null>>()

/** Each tab's reader frame in reading mode, where the page curl captures the spreads. */
export const bookReaderFrames = {
  get: (tabId: string) => readerFrames.get(tabId),
  set: (tabId: string, frame: RefObject<View | null>) => readerFrames.set(tabId, frame),
  delete: (tabId: string, frame: RefObject<View | null>) => {
    if (readerFrames.get(tabId) === frame) readerFrames.delete(tabId)
  },
}
