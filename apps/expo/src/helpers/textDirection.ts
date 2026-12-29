import { normalizeInterlinearMode, type InterlinearMode } from './interlinearDisplayMode'

const FIRST_NEW_TESTAMENT_BOOK = 40

/**
 * Whether a version's text of a book reads from right to left: BHG is Hebrew, then Greek. Its
 * transliteration alone is written in Latin letters: it reads as any text of theirs.
 */
export const isRightToLeftText = (
  version: string,
  book: number | string | undefined,
  interlinearMode?: InterlinearMode
) =>
  normalizeInterlinearMode(interlinearMode) !== 'transliteration' &&
  (version === 'BHS' || (version === 'BHG' && Number(book) < FIRST_NEW_TESTAMENT_BOOK))
