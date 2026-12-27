import { Data, Effect } from 'effect'

import {
  BiblePassageDto,
  BiblePassageReferenceDto,
  BiblePassageVerseDto,
  BiblePassageVersionDto,
} from '@bible-strong/resource-domain/contracts/biblePassageContract'
import {
  getSupportedOsisBookId,
  getSupportedOsisBookNumber,
} from '@bible-strong/bible-reference-parser/osis-reference'
import {
  createBibleReferenceParser,
  type BibleReferenceParser,
} from '@bible-strong/bible-reference-parser/reference-parser'
import { isOrdinaryBibleVersionId } from '@bible-strong/resource-catalog/ordinary-bibles'

import {
  BibleChapterRepository,
  BibleVerseSelectionNotFound,
  UnsupportedBibleVersion,
  type BibleChapterRepositoryError,
} from './bibleChapter'
import { passageReference } from '../search/libraryDocuments'

/** The address of the public site a passage links to (ADR-0053). */
export const PUBLIC_SITE_URL = 'https://bible-strong.app'

export type BiblePassageLocation = {
  book: number
  chapter: number
  startVerse?: number
  endVerse?: number
}

/** A reference the parser reads as no passage, or as more than one chapter. */
export class BiblePassageReferenceInvalid extends Data.TaggedError('BiblePassageReferenceInvalid')<{
  readonly reference: string
  readonly reason: 'unreadable' | 'several-passages' | 'several-chapters'
}> {}

let parsers: BibleReferenceParser[] | undefined
const referenceParsers = () =>
  (parsers ??= [createBibleReferenceParser('fr'), createBibleReferenceParser('en')])

const OSIS_POINT = /^([1-4]?[A-Za-z]+)\.(\d+)(?:\.(\d+))?$/u

const osisPoint = (value: string) => {
  const match = OSIS_POINT.exec(value)
  if (!match) return undefined
  const book = getSupportedOsisBookNumber(match[1]!)
  if (!book) return undefined
  return {
    book,
    chapter: Number(match[2]),
    ...(match[3] ? { verse: Number(match[3]) } : {}),
  }
}

/**
 * Reads a reference as a reader writes it, in French or in English (`Jean 3:16`,
 * `Ps 23`, `John 3:16-18`), as one passage of one chapter: a verse, a range of verses or the
 * whole chapter. The French reading is tried first; a reference it does not read is read in
 * English.
 */
export const parseBiblePassageReference = (
  reference: string
): BiblePassageLocation | BiblePassageReferenceInvalid['reason'] => {
  const osis = referenceParsers()
    .map(parser => parser.parse(reference).osis())
    .find(Boolean)
  if (!osis) return 'unreadable'
  if (osis.includes(',')) return 'several-passages'
  const [startValue, endValue] = osis.split('-')
  const start = osisPoint(startValue!)
  const end = endValue ? osisPoint(endValue) : start
  if (!start || !end) return 'unreadable'
  if (start.book !== end.book || start.chapter !== end.chapter) return 'several-chapters'
  if (start.verse === undefined) return { book: start.book, chapter: start.chapter }
  return {
    book: start.book,
    chapter: start.chapter,
    startVerse: start.verse,
    endVerse: Math.max(start.verse, end.verse ?? start.verse),
  }
}

const osisOf = ({ book, chapter, startVerse, endVerse }: BiblePassageLocation) => {
  const id = getSupportedOsisBookId(book)!
  if (startVerse === undefined) return `${id}.${chapter}`
  return endVerse !== undefined && endVerse !== startVerse
    ? `${id}.${chapter}.${startVerse}-${id}.${chapter}.${endVerse}`
    : `${id}.${chapter}.${startVerse}`
}

/** The page of the public site that reads the passage, as its routes spell it (ADR-0053). */
export const biblePassageUrl = (versionId: string, location: BiblePassageLocation): string => {
  const segments = [
    'bible',
    versionId.toLowerCase().replaceAll('_', '-'),
    getSupportedOsisBookId(location.book)!.toLowerCase(),
    String(location.chapter),
  ]
  if (location.startVerse !== undefined) {
    segments.push(
      location.endVerse !== undefined && location.endVerse !== location.startVerse
        ? `${location.startVerse}-${location.endVerse}`
        : String(location.startVerse)
    )
  }
  return `${PUBLIC_SITE_URL}/${segments.join('/')}`
}

// A Bible may keep the number of a verse its manuscripts omit, empty or with a bracket only.
const hasText = (text: string) => /[\p{L}\p{N}]/u.test(text)
const collapse = (text: string) => text.replace(/\s+/gu, ' ').trim()

/**
 * Reads a passage for an outside site (ADR-0130): the verses of one chapter that have text,
 * their text in one paragraph, the copyright notice of the Bible and the public page that
 * opens the passage in the application.
 */
export const readBiblePassage = (input: {
  versionId: string
  reference: string
  language: 'fr' | 'en'
}): Effect.Effect<
  BiblePassageDto,
  | BiblePassageReferenceInvalid
  | UnsupportedBibleVersion
  | BibleVerseSelectionNotFound
  | BibleChapterRepositoryError,
  BibleChapterRepository
> =>
  Effect.gen(function* () {
    if (!isOrdinaryBibleVersionId(input.versionId)) {
      return yield* new UnsupportedBibleVersion({ versionId: input.versionId })
    }
    const location = parseBiblePassageReference(input.reference)
    if (typeof location === 'string') {
      return yield* new BiblePassageReferenceInvalid({
        reference: input.reference,
        reason: location,
      })
    }
    const repository = yield* BibleChapterRepository
    const chapter = yield* repository.findActiveChapter({
      versionId: input.versionId,
      book: location.book,
      chapter: location.chapter,
    })
    const verses = chapter.verses.filter(
      verse =>
        hasText(verse.text) &&
        (location.startVerse === undefined ||
          (verse.number >= location.startVerse && verse.number <= location.endVerse!))
    )
    if (verses.length === 0) {
      return yield* new BibleVerseSelectionNotFound({
        versionId: input.versionId,
        locations: [
          { book: location.book, chapter: location.chapter, verse: location.startVerse ?? 1 },
        ],
      })
    }
    return new BiblePassageDto({
      reference: new BiblePassageReferenceDto({
        label: passageReference(
          input.language,
          location.book,
          location.chapter,
          location.startVerse,
          location.endVerse
        ),
        osis: osisOf(location),
        book: location.book,
        chapter: location.chapter,
        ...(location.startVerse !== undefined
          ? { startVerse: location.startVerse, endVerse: location.endVerse! }
          : {}),
      }),
      version: new BiblePassageVersionDto({
        id: chapter.versionId,
        revision: chapter.revision,
        ...(chapter.attribution ? { attribution: chapter.attribution } : {}),
      }),
      text: verses.map(verse => collapse(verse.text)).join(' '),
      verses: verses.map(
        verse => new BiblePassageVerseDto({ number: verse.number, text: collapse(verse.text) })
      ),
      url: biblePassageUrl(chapter.versionId, location),
    })
  })
