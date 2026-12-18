import { atom } from 'jotai/vanilla'

/**
 * Reading mode: the Bible reads like a book, page by page, with nothing else on screen. Entered from
 * the reader's menu on a large landscape screen, or by folding an iPhone Duo half open.
 */
export const readingModeAtom = atom(false)

/**
 * Reading mode's buttons are on screen, called by a tap on the page. The status bar comes back
 * with them, as in Books, and leaves with them.
 */
export const readingControlsShownAtom = atom(false)
