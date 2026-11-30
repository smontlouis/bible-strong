import { BHG_INTERLINEAR_IDENTITY } from '@bible-strong/resource-catalog/interlinear-bible-identity'
import { isStrongBibleVersionId } from '@bible-strong/resource-catalog/strong-bibles'
import {
  DEFAULT_RESOURCE_LANGUAGE,
  isResourceLanguage,
  WEB_APP_ORIGIN,
  type ResourceLanguage,
} from '../resources/publicSite'
import { bibleBookSlug, findBibleBook } from './bibleBooks'
import { bibleVersionSlug, findBibleVersion, type BibleVersion } from './bibleVersions'

/**
 * How a Bible is read (ADR-0053). `interlinear` reads the original-language Bible word by
 * word; its glosses exist in French and in English, so the path names their language.
 */
export const BIBLE_PRESENTATIONS = ['text', 'strong', 'reverse-interlinear', 'interlinear'] as const
export type BiblePresentation = (typeof BIBLE_PRESENTATIONS)[number]

/** The original-language Bible every interlinear presentation is aligned on. */
export const INTERLINEAR_VERSION_ID: string = BHG_INTERLINEAR_IDENTITY.applicationVersionId

export type BiblePassage = { startVerse: number; endVerse?: number }

export type BibleRoute = {
  version: BibleVersion
  presentation: BiblePresentation
  book: number
  chapter: number
  passage?: BiblePassage
  /** The gloss language of the `interlinear` presentation. */
  gloss?: ResourceLanguage
}

export type BibleLocation = {
  versionId: string
  presentation?: BiblePresentation
  book: number
  chapter: number
  passage?: BiblePassage
  gloss?: ResourceLanguage
}

const MAX_VERSE_NUMBER = 250

const parsePositiveInteger = (value: string | undefined): number | undefined => {
  if (!value || !/^\d{1,3}$/u.test(value)) return undefined
  const parsed = Number(value)
  return parsed > 0 ? parsed : undefined
}

const parsePassage = (value: string): BiblePassage | undefined => {
  const match = /^(\d{1,3})(?:-(\d{1,3}))?$/u.exec(value)
  if (!match) return undefined
  const startVerse = Number(match[1])
  const endVerse = match[2] === undefined ? undefined : Number(match[2])
  if (startVerse > MAX_VERSE_NUMBER) return undefined
  if (endVerse !== undefined && (endVerse < startVerse || endVerse > MAX_VERSE_NUMBER)) {
    return undefined
  }
  return endVerse === undefined || endVerse === startVerse
    ? { startVerse }
    : { startVerse, endVerse }
}

export const isBiblePresentationSupported = (
  versionId: string,
  presentation: BiblePresentation
): boolean => {
  if (presentation === 'text') return true
  if (presentation === 'interlinear') return versionId === INTERLINEAR_VERSION_ID
  // Every Strong-tagged translation is aligned on the original-language Bible.
  return isStrongBibleVersionId(versionId)
}

/**
 * The study aids a version is labelled with beyond its text. The interlinear is the
 * original-language Bible: a translation aligned on it is labelled by its Strong numbers.
 */
export const bibleVersionAids = (versionId: string): ('strong' | 'interlinear')[] => [
  ...(isBiblePresentationSupported(versionId, 'strong') ? (['strong'] as const) : []),
  ...(isBiblePresentationSupported(versionId, 'interlinear') ? (['interlinear'] as const) : []),
]

export const supportedBiblePresentations = (versionId: string): BiblePresentation[] =>
  BIBLE_PRESENTATIONS.filter(presentation => isBiblePresentationSupported(versionId, presentation))

/**
 * The reading mode to keep when moving to another version: the same one when it exists,
 * the matching interlinear between a translation and the original-language Bible, or the
 * plain text.
 */
export const closestBiblePresentation = (
  versionId: string,
  presentation: BiblePresentation
): BiblePresentation => {
  if (isBiblePresentationSupported(versionId, presentation)) return presentation
  const counterpart =
    presentation === 'interlinear'
      ? 'reverse-interlinear'
      : presentation === 'reverse-interlinear'
        ? 'interlinear'
        : undefined
  return counterpart && isBiblePresentationSupported(versionId, counterpart) ? counterpart : 'text'
}

const isPresentationSegment = (value: string | undefined): value is BiblePresentation =>
  value !== 'text' && (BIBLE_PRESENTATIONS as readonly string[]).includes(value ?? '')

type BibleRoutePrefix = {
  version: BibleVersion
  presentation: BiblePresentation
  gloss?: ResourceLanguage
  /** Where the book segment stands. */
  position: number
}

/** `:version[/:presentation[/:language]]`, the part every Bible path starts with. */
const parseBibleRoutePrefix = (segments: readonly string[]): BibleRoutePrefix | undefined => {
  const version = findBibleVersion(segments[0])
  if (!version) return undefined
  const presentation: BiblePresentation = isPresentationSegment(segments[1]) ? segments[1] : 'text'
  if (!isBiblePresentationSupported(version.id, presentation)) return undefined
  const gloss = presentation === 'interlinear' ? segments[2]?.toLowerCase() : undefined
  if (presentation === 'interlinear' && !isResourceLanguage(gloss)) return undefined
  const position = presentation === 'text' ? 1 : presentation === 'interlinear' ? 3 : 2
  return { version, presentation, position, ...(isResourceLanguage(gloss) ? { gloss } : {}) }
}

/**
 * Parses the grammar of ADR-0053:
 *
 * - `/bible/:version[/strong|/reverse-interlinear]/:book/:chapter[/:passage]`
 * - `/bible/:version/interlinear/:language/:book/:chapter[/:passage]`
 *
 * Only canonical OSIS book identities are accepted; the chapter still has to be checked
 * against the coverage of the version.
 */
export const parseBibleRoute = (path: string | undefined): BibleRoute | undefined => {
  const segments = (path ?? '').split('/').filter(Boolean)
  const prefix = parseBibleRoutePrefix(segments)
  if (!prefix) return undefined
  const { version, presentation, gloss, position } = prefix
  if (segments.length < position + 2 || segments.length > position + 3) return undefined

  const book = findBibleBook(segments[position])
  const chapter = parsePositiveInteger(segments[position + 1])
  if (!book || !chapter) return undefined

  const passageSegment = segments[position + 2]
  const passage = passageSegment === undefined ? undefined : parsePassage(passageSegment)
  if (passageSegment !== undefined && !passage) return undefined

  return {
    version,
    presentation,
    book,
    chapter,
    ...(passage ? { passage } : {}),
    ...(gloss ? { gloss } : {}),
  }
}

/** The segment that stands for the chapter in the address of a Book introduction (ADR-0121). */
export const BIBLE_INTRODUCTION_SEGMENT = 'introduction'

/** The books that have an introduction: the 66 books of the Protestant canon. */
export const hasBibleIntroduction = (book: number): boolean =>
  Number.isInteger(book) && book >= 1 && book <= 66

export type BibleIntroductionRoute = {
  version: BibleVersion
  /** The reading mode the address was written in; the page itself is the same in every mode. */
  presentation: BiblePresentation
  book: number
  gloss?: ResourceLanguage
}

/**
 * Parses the address of a Book introduction, `/bible/:version/:book/introduction`. The study
 * workspace also writes it after a reading mode (`/bible/kjv/strong/john/introduction`); such
 * an address is read too, and leads to the one the site serves.
 */
export const parseBibleIntroductionRoute = (
  path: string | undefined
): BibleIntroductionRoute | undefined => {
  const segments = (path ?? '').split('/').filter(Boolean)
  const prefix = parseBibleRoutePrefix(segments)
  if (!prefix) return undefined
  const { version, presentation, gloss, position } = prefix
  if (segments.length !== position + 2) return undefined
  if (segments[position + 1]?.toLowerCase() !== BIBLE_INTRODUCTION_SEGMENT) return undefined
  const book = findBibleBook(segments[position])
  if (!book || !hasBibleIntroduction(book)) return undefined
  return { version, presentation, book, ...(gloss ? { gloss } : {}) }
}

/**
 * The address of a book's introduction in a version. An introduction is the same in every
 * reading mode, so it has one address per version: the text one. The interlinear is the
 * exception: its glosses give the language of the page, so its introduction has one address
 * per gloss language, read in that language and linked into the same interlinear.
 */
export const buildBibleIntroductionPath = ({
  versionId,
  book,
  gloss,
}: {
  versionId: string
  book: number
  gloss?: ResourceLanguage
}): string => {
  const bookSlug = bibleBookSlug(book)
  if (!bookSlug || !hasBibleIntroduction(book)) throw new Error('BIBLE_ROUTE_INVALID')
  const mode = gloss && versionId === INTERLINEAR_VERSION_ID ? `/interlinear/${gloss}` : ''
  return `/bible/${bibleVersionSlug(versionId)}${mode}/${bookSlug}/${BIBLE_INTRODUCTION_SEGMENT}`
}

/** The gloss language an introduction address keeps: the interlinear's, and none otherwise. */
export const bibleIntroductionGloss = (route: {
  presentation: BiblePresentation
  gloss?: ResourceLanguage
}): ResourceLanguage | undefined => (route.presentation === 'interlinear' ? route.gloss : undefined)

export const buildBiblePath = ({
  versionId,
  presentation = 'text',
  book,
  chapter,
  passage,
  gloss,
}: BibleLocation): string => {
  const bookSlug = bibleBookSlug(book)
  if (!bookSlug || !isBiblePresentationSupported(versionId, presentation)) {
    throw new Error('BIBLE_ROUTE_INVALID')
  }
  const segments = [
    'bible',
    bibleVersionSlug(versionId),
    ...(presentation === 'text' ? [] : [presentation]),
    ...(presentation === 'interlinear' ? [gloss ?? DEFAULT_RESOURCE_LANGUAGE] : []),
    bookSlug,
    String(chapter),
  ]
  if (passage) {
    segments.push(
      passage.endVerse !== undefined && passage.endVerse !== passage.startVerse
        ? `${passage.startVerse}-${passage.endVerse}`
        : String(passage.startVerse)
    )
  }
  return `/${segments.join('/')}`
}

/**
 * The verse page of a verse read in a version, whatever the mode the reader is in. A verse in
 * a study mode is not indexed: the verse page read as text is the one search engines know.
 */
export const buildBibleVersePath = ({
  versionId,
  book,
  chapter,
  verse,
}: Pick<BibleLocation, 'versionId' | 'book' | 'chapter'> & { verse: number }): string =>
  buildBiblePath({ versionId, book, chapter, passage: { startVerse: verse } })

/** `/bible/:version` — the books and chapters of a version. */
export const buildBibleVersionPath = (versionId: string): string =>
  `/bible/${bibleVersionSlug(versionId)}`

/** The study workspace shares this grammar, so the same path opens the same reading. */
export const buildWebAppBibleUrl = (location: BibleLocation): string =>
  `${WEB_APP_ORIGIN}${buildBiblePath(location)}`

/** The same introduction in the study workspace, which opens it before chapter 1. */
export const buildWebAppBibleIntroductionUrl = (location: {
  versionId: string
  book: number
}): string => `${WEB_APP_ORIGIN}${buildBibleIntroductionPath(location)}`
