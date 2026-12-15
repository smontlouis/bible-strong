import { atom } from 'jotai/vanilla'
import type { BookPageTurn } from './BibleDOM/bookPages'

/**
 * In book reading (a foldable half open, held like a book), the footer's arrows turn the page of
 * the tab's reader instead of the chapter; the page moves on to the chapter past its last spread.
 */
export const bookPageTurnAtom = atom<(BookPageTurn & { tabId: string }) | null>(null)
