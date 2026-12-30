import {
  bibleVersification,
  passageInVersification,
  type VersificationId,
} from '@bible-strong/resource-domain/versification'
import { bibleBookName } from '../bible/bibleBooks'
import { buildBiblePath } from '../bible/bibleRoutes'
import { CONTENT_BIBLE_VERSIONS, type ContentLanguage } from '../resources/contentLanguages'

/** A reference as the page prints it, and the page of the Bible it opens when there is one. */
export type ReferenceLink = { label: string; path?: string }

const LAST_BOOK = 66
const PSALMS = 19
/** Books of one chapter: `Jude 3` is a verse. */
const ONE_CHAPTER_BOOKS = new Set([31, 57, 63, 64, 65])

const booksByName = new Map([
  ...Array.from({ length: LAST_BOOK }, (_, at) => [bibleBookName(at + 1, 'en'), at + 1] as const),
  ['Psalm', PSALMS] as const,
])

type Passage = { book: number; chapter: number; startVerse?: number; endVerse?: number }

const BOOK = /^(?:([1-3]? ?\p{L}[\p{L} ]*?) )?(\d.*)$/u
const numbers = (text: string): number[] => (text.match(/\d+/gu) ?? []).map(Number)

/**
 * One reference in English: `Acts 2:38–39`, `Genesis 1–2`, `Romans 12:17–13:7`, `Jude 14–15`, or
 * `21:25` in the book of the one before it. A passage that leaves its chapter opens the chapter
 * it starts in; verses apart (`16:15, 33`) open together, from the first to the last.
 */
const parsePassage = (reference: string, before?: Passage): Passage | undefined => {
  const match = BOOK.exec(reference)
  if (!match) return undefined
  const book = match[1] ? booksByName.get(match[1]) : before?.book
  if (!book) return undefined
  const [first = '', second, ...more] = match[2]!.split(':')
  if (ONE_CHAPTER_BOOKS.has(book) && second === undefined) {
    const verses = numbers(first)
    return { book, chapter: 1, startVerse: verses[0], endVerse: verses.at(-1) }
  }
  const chapter = numbers(first)[0]
  if (!chapter) return undefined
  if (second === undefined || more.length) return { book, chapter }
  const verses = numbers(second)
  return { book, chapter, startVerse: Math.min(...verses), endVerse: Math.max(...verses) }
}

/**
 * The files write their references as the best-known French Bible prints them: with the numbers
 * of the King James, but for three passages it numbers otherwise.
 */
const WRITTEN_AS_HEBREW = new Set(['23-9', '19-51', '47-13'])
const writtenIn = ({ book, chapter }: Passage): VersificationId =>
  WRITTEN_AS_HEBREW.has(`${book}-${chapter}`) ? 'org' : 'bs-kjv'

const inBible = (passage: Passage, versionId: string): Passage | undefined => {
  const { startVerse, endVerse } = passage
  const numbering = bibleVersification(versionId)
  if (startVerse === undefined || !numbering) return passage
  return passageInVersification(writtenIn(passage), numbering, {
    ...passage,
    startVerse,
    endVerse: endVerse ?? startVerse,
  })
}

/** The label with the numbers of the Bible it opens (`Isaiah 9:5` is 9:6 in the King James). */
const renumbered = (label: string, from: Passage, to: Passage): string => {
  if (from.chapter === to.chapter && from.startVerse === to.startVerse) return label
  const end = to.endVerse === to.startVerse ? '' : `–${to.endVerse}`
  return label.replace(
    /\d+([.:,]\s?)\d+(?:[–-]\d+)?$/u,
    (_, separator: string) => `${to.chapter}${separator}${to.startVerse}${end}`
  )
}

/**
 * The references of a line, separated by semicolons, in the language of the page. They are
 * understood from the same line in English, whose books the site knows by name.
 */
export const readReferences = (
  language: ContentLanguage,
  written: string,
  english: string
): ReferenceLink[] => {
  const versionId = CONTENT_BIBLE_VERSIONS[language]
  const labels = written.split(/\s?;\s?/u)
  const originals = english.split(/\s?;\s?/u)
  let before: Passage | undefined
  return labels.map((label, at) => {
    // Two lines that do not match, after a correction in one language: the words alone.
    const passage =
      labels.length === originals.length ? parsePassage(originals[at]!.trim(), before) : undefined
    if (!passage) return { label }
    before = passage
    const opened = inBible(passage, versionId)
    if (!opened) return { label }
    const { book, chapter, startVerse, endVerse } = opened
    return {
      label: renumbered(label, passage, opened),
      path: buildBiblePath({
        versionId,
        book,
        chapter,
        ...(startVerse === undefined ? {} : { passage: { startVerse, endVerse } }),
      }),
    }
  })
}
