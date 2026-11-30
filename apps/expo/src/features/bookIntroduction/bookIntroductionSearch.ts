import books, { type Book } from '~assets/bible_versions/books-desc'
import { createBibleRouteTab } from '~features/bible/bibleRouteTab'
import type { SearchEntityResult } from '~features/search/shared/searchResultTypes'

type Translate = (key: string) => string

const MAX_INTRODUCTIONS = 3
const INTRODUCTION_WORD = 'introduction'

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()

const words = (value: string) =>
  normalize(value)
    .split(/[\s'’-]+/u)
    .filter(Boolean)

// « intro », « introduction »: the word that names the page rather than the book.
const namesTheIntroduction = (word: string) =>
  word.length >= 3 && INTRODUCTION_WORD.startsWith(word)

const isNumber = (word: string | undefined) => word !== undefined && /^\d+$/u.test(word)

// « 1 jean » → 1 and « jean »: the number of a book stands apart from its name.
const numbered = (parts: string[]) =>
  isNumber(parts[0])
    ? { number: parts[0], name: parts.slice(1) }
    : { number: undefined, name: parts }

/**
 * The books whose introduction a typed query asks for (ADR-0121): « Jean », « introduction Jean »
 * or « intro 1 jean ». The other words of the query start the book's name from its beginning, in
 * the reading language or in French, and a number before them is the book's own; the closest names
 * come first, and only a few are offered.
 */
export const findBookIntroductions = (query: string, t: Translate): Book[] => {
  const asked = numbered(words(query).filter(word => !namesTheIntroduction(word)))
  // A number after the name names a chapter (« Jean 3 »), not a book.
  if (asked.name.join('').length < 2 || asked.name.some(isNumber)) return []
  const ranked = books.flatMap(book => {
    if (book.Numero > 66) return []
    const ranks = [t(book.Nom), book.Nom].flatMap(label => {
      const name = numbered(words(label))
      if (asked.number !== undefined && asked.number !== name.number) return []
      if (asked.name.length > name.name.length) return []
      if (!asked.name.every((word, index) => name.name[index]!.startsWith(word))) return []
      const whole = asked.name.join(' ') === name.name.join(' ')
      // « Jean » is John before 1 John; « 1 Jean » is 1 John alone.
      return [whole ? (name.number === asked.number ? 0 : 1) : 2]
    })
    return ranks.length ? [{ book, rank: Math.min(...ranks) }] : []
  })
  return ranked
    .sort((left, right) => left.rank - right.rank || left.book.Numero - right.book.Numero)
    .slice(0, MAX_INTRODUCTIONS)
    .map(({ book }) => book)
}

/** « Jean · Introduction », as the reader's header names it. */
export const getBookIntroductionTitle = (book: Book, t: Translate) =>
  `${t(book.Nom)} · ${t('bookIntroduction.title')}`

/**
 * The introduction of a book as a search result: it carries the tab it opens, as the catalog's
 * results do, so every surface that opens a catalog result opens it.
 */
export const getBookIntroductionSearchItem = (
  book: Book,
  version: string,
  t: Translate
): SearchEntityResult => {
  const title = getBookIntroductionTitle(book, t)
  const { id: _id, ...tab } = {
    ...createBibleRouteTab({ version, book, chapter: 1, bookIntro: true }),
    title,
  }
  return {
    id: `book-introduction:${book.Numero}`,
    type: 'passages',
    iconType: 'passages',
    title,
    catalogResult: {
      id: `book-introduction:${book.Numero}`,
      title,
      type: 'passages',
      tab,
    },
  }
}
