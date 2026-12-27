/**
 * What a reader types to add passages: « ps 2-4, jean 3.1-21, 5 ». One entry between two commas
 * or semicolons; an entry without a book goes on in the last one named, and after verses a number
 * past a comma is a verse of the same chapter (« Jean 3:16,18 »).
 */
import { getBook } from '~helpers/bibleBookCatalog'
import {
  getReferenceLanguagesToTry,
  parseBibleReferenceInput,
  type BcvLanguage,
} from '~helpers/bcvParser'
import type { WordTable } from './generator'
import { bookRange, boundedRange, chaptersIn, type PassageRange } from './passages'

export interface TypedPassage {
  text: string
  /** Undefined when the entry names no passage of the plan's Bible. */
  range?: PassageRange
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

/** Shorter beginnings of a name fit too many books. */
const MIN_PREFIX = 3

/** The book a name or an abbreviation stands for, in the reader's language first. */
const findBook = (
  name: string,
  books: readonly number[],
  language: BcvLanguage,
  bookName: (book: number) => string
): number | undefined => {
  const typed = plain(name)
  if (!typed) return undefined
  const names = books.map(book => ({ book, name: plain(bookName(book)) }))
  const exact = names.find(item => item.name === typed)
  if (exact) return exact.book
  // The parser only knows an abbreviation with its capital, before a verse.
  const reference = `${name.trim().replace(/\p{L}/u, letter => letter.toUpperCase())} 1:1`
  for (const tried of getReferenceLanguagesToTry(language)) {
    const book = parseBibleReferenceInput(reference, tried).segments[0]?.book
    if (book) return books.includes(book) ? book : undefined
  }
  return typed.length < MIN_PREFIX
    ? undefined
    : names.find(item => item.name.startsWith(typed))?.book
}

/**
 * A book, or none, then a chapter, a verse, and where the passage ends. « 3 à 5 » and « 3v16 »
 * start with a number like « 3 Jean », but name no book.
 */
const ENTRY =
  /^((?!\d+\s*(?:v\.?|à)\s*\d)(?:[1-5]\.?\s*)?\p{L}[^\d:]*?)?\s*(?:(\d+)(?:\s*(?:[.:]|v\.?)\s*(\d+))?(?:\s*[-–—à]\s*(\d+)(?:\s*(?:[.:]|v\.?)\s*(\d+))?)?)?$/iu

/** German writes « Joh 3,16-18 », and « 3,16.18 » for verses 16 and 18. */
const withColons = (input: string, language: BcvLanguage) =>
  language === 'de'
    ? input.replace(/(\d+),(\d+)/g, '$1:$2').replace(/(:\d+(?:[-–—]\d+)?)\.(?=\d)/g, '$1,')
    : input

export const parseTypedPassages = (
  input: string,
  { words, books, language }: { words: WordTable; books: readonly number[]; language: BcvLanguage },
  bookName: (book: number) => string = book => getBook(book)?.Nom ?? ''
): TypedPassage[] => {
  let book: number | undefined
  // The chapter whose verses the last entry read: a number after a comma goes on in it.
  let versesOf: number | undefined
  const written = withColons(input, language)
  return written.split(/([,;\n])/).flatMap((raw, index, parts) => {
    if (index % 2) return []
    const text = raw.trim()
    if (!text) return []
    const match = ENTRY.exec(text)
    if (!match) return [{ text }]
    const [first, firstVerse, last, lastVerse] = match
      .slice(2)
      .map(part => (part === undefined ? undefined : Number(part)))
    if (match[1]) {
      book = findBook(match[1], books, language, bookName)
      versesOf = undefined
    }
    if (parts[index - 1] !== ',') versesOf = undefined
    if (!book) return [{ text }]
    if (first === undefined)
      return match[1] ? [{ text, range: bookRange(words, book) }] : [{ text }]

    // « Jean 3:16,18 », or « Jude 1-5 »: the numbers are verses.
    const verseChapter =
      firstVerse !== undefined || lastVerse !== undefined
        ? undefined
        : (versesOf ?? (chaptersIn(words, book) === 1 && (last ?? first) > 1 ? 1 : undefined))
    const range = boundedRange(
      words,
      verseChapter !== undefined
        ? {
            book,
            startChapter: verseChapter,
            startVerse: first,
            endChapter: verseChapter,
            endVerse: last ?? first,
          }
        : firstVerse !== undefined
          ? {
              book,
              startChapter: first,
              startVerse: firstVerse,
              endChapter: lastVerse === undefined ? first : (last ?? first),
              endVerse: lastVerse ?? last ?? firstVerse,
            }
          : {
              book,
              startChapter: first,
              startVerse: 1,
              endChapter: last ?? first,
              endVerse: lastVerse ?? Infinity,
            }
    )
    if (range && (firstVerse !== undefined || verseChapter !== undefined))
      versesOf = range.endChapter
    return [range ? { text, range } : { text }]
  })
}
