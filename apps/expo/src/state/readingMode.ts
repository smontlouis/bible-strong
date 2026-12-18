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

/**
 * The Strong or interlinear display of the reader on reading mode's screen, for its « S » button:
 * which sheet it opens, whether a mode shows, and whether that mode is an interlinear (whose text is
 * already alone: « Texte seul » leaves its button off then). Null for a Bible without them.
 */
export type ReadingTextMode = {
  kind: 'strong' | 'interlinear'
  active: boolean
  interlinear: boolean
} | null
export const readingTextModeAtom = atom<ReadingTextMode>(null)

/** Reading mode's screen asks the reader on it to open its Strong or interlinear sheet. */
export const readingTextModeRequestAtom = atom(0)

/** The passage of the reader on reading mode's screen, for its book and version buttons. */
export const readingPassageAtom = atom<{ reference: string; version: string } | null>(null)

/** Reading mode's screen asks the reader on it to open its book or version selector. */
export const readingSelectorRequestAtom = atom<{ kind: 'book' | 'version'; id: number } | null>(
  null
)
