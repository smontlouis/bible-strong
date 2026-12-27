import books, { type Book } from '~assets/bible_versions/books-desc'
import { isBibleCanonId, type BibleCanonId } from '@bible-strong/resource-domain/bible-canon'

export { isBibleCanonId }
export type { BibleCanonId }
export type BibleBookCorpus = 'old' | 'deuterocanonical' | 'septuagint' | 'new'
export type BibleTestament = 'old' | 'new'

/** The label of the one Testament a version holds, as a translation key. */
export const TESTAMENT_LABEL_KEYS: Record<BibleTestament, string> = {
  old: 'versionSelector.testament.old',
  new: 'versionSelector.testament.new',
}

const PROTESTANT_BOOK_ORDER = Array.from({ length: 66 }, (_, index) => index + 1)
const GENESIS_TO_NEHEMIAH = Array.from({ length: 16 }, (_, index) => index + 1)
const JOB_TO_SONG_OF_SONGS = Array.from({ length: 5 }, (_, index) => index + 18)
const MAJOR_PROPHETS_BEFORE_BARUCH = [23, 24, 25]
const EZEKIEL_TO_MALACHI = Array.from({ length: 14 }, (_, index) => index + 26)
const NEW_TESTAMENT = Array.from({ length: 27 }, (_, index) => index + 40)

const CLEMENTINE_BOOK_ORDER = [
  ...GENESIS_TO_NEHEMIAH,
  67,
  68,
  17,
  ...JOB_TO_SONG_OF_SONGS,
  69,
  70,
  ...MAJOR_PROPHETS_BEFORE_BARUCH,
  71,
  ...EZEKIEL_TO_MALACHI,
  72,
  73,
  ...NEW_TESTAMENT,
]

const CATHOLIC_BOOK_ORDER = [
  ...GENESIS_TO_NEHEMIAH,
  67,
  68,
  17,
  72,
  73,
  ...JOB_TO_SONG_OF_SONGS,
  69,
  70,
  ...MAJOR_PROPHETS_BEFORE_BARUCH,
  71,
  ...EZEKIEL_TO_MALACHI,
  ...NEW_TESTAMENT,
]

const THEOTEX_SEPTUAGINT_BOOK_ORDER = [
  ...Array.from({ length: 14 }, (_, index) => index + 1),
  74,
  15,
  16,
  17,
  68,
  67,
  72,
  73,
  75,
  76,
  19,
  20,
  21,
  22,
  18,
  69,
  70,
  77,
  28,
  30,
  33,
  29,
  31,
  32,
  34,
  35,
  36,
  37,
  38,
  39,
  23,
  24,
  71,
  25,
  26,
  27,
]

const BOOK_ORDER_BY_CANON: Record<BibleCanonId, number[]> = {
  'protestant-66': PROTESTANT_BOOK_ORDER,
  'catholic-73': CATHOLIC_BOOK_ORDER,
  'clementine-vulgate': CLEMENTINE_BOOK_ORDER,
  'theotex-septuagint': THEOTEX_SEPTUAGINT_BOOK_ORDER,
}

const booksById = new Map<number, Book>(books.map(book => [book.Numero, book]))

export const getBook = (bookId: number) => booksById.get(bookId)

export const getBookCorpus = (bookId: number): BibleBookCorpus | undefined => {
  if (bookId >= 1 && bookId <= 39) return 'old'
  if (bookId >= 40 && bookId <= 66) return 'new'
  if (bookId >= 67 && bookId <= 73) return 'deuterocanonical'
  if (bookId >= 74 && bookId <= 77) return 'septuagint'
  return undefined
}

export const isBookInTestament = (bookId: number, testament: BibleTestament) => {
  const corpus = getBookCorpus(bookId)
  return testament === 'old'
    ? corpus === 'old' || corpus === 'deuterocanonical' || corpus === 'septuagint'
    : corpus === 'new'
}

export const getBooksForCanon = (
  canonId: BibleCanonId,
  availableBookNumbers?: readonly number[]
) => {
  const availableBooks = availableBookNumbers?.length ? new Set(availableBookNumbers) : undefined

  return BOOK_ORDER_BY_CANON[canonId]
    .filter(bookId => !availableBooks || availableBooks.has(bookId))
    .map(getBook)
    .filter((book): book is Book => Boolean(book))
}

export const getBookOrderForCanon = (canonId: BibleCanonId, bookId: number) => {
  const index = BOOK_ORDER_BY_CANON[canonId].indexOf(bookId)
  return index === -1 ? Number.MAX_SAFE_INTEGER : index + 1
}

export const getBookIdsForCanon = (canonId: BibleCanonId): readonly number[] =>
  BOOK_ORDER_BY_CANON[canonId]
