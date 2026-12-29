const FIRST_NEW_TESTAMENT_BOOK = 40

/** Whether a version's text of a book reads from right to left: BHG is Hebrew, then Greek. */
export const isRightToLeftText = (version: string, book: number | string | undefined) =>
  version === 'BHS' || (version === 'BHG' && Number(book) < FIRST_NEW_TESTAMENT_BOOK)
