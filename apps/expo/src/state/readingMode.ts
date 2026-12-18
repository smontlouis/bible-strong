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

/**
 * The room the status bar takes on each side when it shows, in reading mode. The pages keep it
 * free all the time, so the status bar floats over their margin instead of squeezing them at
 * each tap (on an iPhone Duo held open, a whole column on the right).
 */
export type ReadingModeRoom = { top: number; left: number; right: number }
export const readingModeRoomAtom = atom<ReadingModeRoom>({ top: 0, left: 0, right: 0 })

/**
 * Reading mode is on its own screen (app/reading.tsx), holding the workspace's reader: that reader
 * is the one that reads like a book; the others keep their usual page.
 */
export const readingScreenOpenAtom = atom(false)

/** Reading mode's screen asks the reader on it to open the page's settings (the Aa button). */
export const readingSettingsRequestAtom = atom(0)
