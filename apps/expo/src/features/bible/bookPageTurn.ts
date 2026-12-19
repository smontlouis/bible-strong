import { atom } from 'jotai/vanilla'
import type { RefObject } from 'react'
import type { View } from 'react-native'
import type { BookPageTurn } from './BibleDOM/bookPages'

/**
 * In book reading (a foldable half open, held like a book), the footer's arrows turn the page of
 * the tab's reader instead of the chapter; the page moves on to the chapter past its last spread.
 */
export const bookPageTurnAtom = atom<(BookPageTurn & { tabId: string }) | null>(null)

/** Each tab whose chapter shows as pages the application may turn (reading mode). */
export const bookPagingAtom = atom<Record<string, boolean>>({})

/** Each tab whose pages read from right to left (Hebrew): its next page lies on the left. */
export const bookRightToLeftAtom = atom<Record<string, boolean>>({})

/**
 * The footer's arrows ask the page curl for a turn, played on its own. The curl says whether it
 * took it: if not, the page turns its own leaf.
 */
export const bookCurlRequests: {
  handle?: (request: {
    tabId: string
    direction: BookPageTurn['direction']
    /** The reader's own swipe, over touches the curl may already follow. */
    swipe?: boolean
  }) => boolean
} = {}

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

type Point = readonly [x: number, y: number]

/**
 * The page curl, while it can turn the active tab's pages: a drag across the reader's frame
 * (useBookCurlGesture) holds the page, in points of the frame.
 */
export const bookCurlInput: {
  current?: {
    /** Whether the drag took the page. */
    dragStart: (start: Point, location: Point, velocityX: number) => boolean
    dragMove: (location: Point) => void
    dragEnd: (location: Point, velocityX: number) => void
    dragCancel: () => void
    /** A turn is under way: a new drag waits. */
    busy: () => boolean
    /** A finger touched the reader at `location`: a drag may follow. */
    touch?: (location: Point) => void
    /** That finger let go, or isn't turning the page. */
    release?: () => void
  }
} = {}
