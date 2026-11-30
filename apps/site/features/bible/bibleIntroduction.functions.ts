import type { BibleVerseTextsDto } from '@bible-strong/resource-domain/contracts/bibleChapterContract'
import type { BookIntroductionResponseDto } from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import {
  bibleVersification,
  convertVerseKeyToOne,
  formatVerseKey,
  parseVerseKey,
} from '@bible-strong/resource-domain/versification'
import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { readAtlasPortraitCatalog } from '../atlas/atlas.functions'
import { entityPortraitUrl } from '../atlas/atlasPortraits'
import { keptLikeAPage } from '../resources/keptLikeAPage'
import { createPageReads } from '../resources/pageReads'
import { readResource } from '../resources/resourceApi'
import { readTimelinePaintings, timelinePaintingUrl } from '../timeline/timelinePaintings'
import { readBibleCoverage } from './bible.functions'
import {
  buildBibleIntroductionView,
  type BibleIntroductionPageData,
  type BookPosition,
} from './bibleIntroduction'
import { bibleIntroductionGloss, parseBibleIntroductionRoute } from './bibleRoutes'
import { hasVerseText, quoteVerseText } from './bibleVerseRules'
import { bibleVersionPageLanguage, defaultBibleVersionId } from './bibleVersions'

export type { BibleIntroductionPageData }

/**
 * A position of an introduction (`org`, ADR-0121) in the numbering of a version, or in its own
 * when the numbering of the version is not known.
 */
const positionIn = (versionId: string, book: number) => {
  const versification = bibleVersification(versionId)
  return (position: BookPosition): BookPosition | undefined => {
    if (!versification) return position
    const key = convertVerseKeyToOne(
      formatVerseKey({ book, chapter: position.chapter, verse: position.verse }),
      'org',
      versification
    )
    const converted = key ? parseVerseKey(key) : undefined
    return converted && converted.book === book
      ? { chapter: converted.chapter, verse: converted.verse }
      : undefined
  }
}

/**
 * `/bible/:version/:book/introduction` — the introduction of a book (ADR-0121). It is the same
 * for every Bible of a language; the version gives the language of the page, the chapters it
 * links to, and the words of the verse where the book says why it was written.
 */
export const loadBibleIntroductionPage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { path: string }) => data)
  .handler(async ({ data }): Promise<BibleIntroductionPageData> => {
    const route = parseBibleIntroductionRoute(data.path)
    if (!route) throw notFound()
    const { version, book } = route
    // The introduction is read as text: an address in a study mode is sent to it beforehand.
    // In the interlinear, it is read in the language of the glosses, and links into them.
    const gloss = bibleIntroductionGloss(route)
    const language = bibleVersionPageLanguage(version, gloss)

    const reads = createPageReads()
    const [coverage, introduction] = await Promise.all([
      readBibleCoverage(version.id),
      readResource<BookIntroductionResponseDto>(`/v1/book-introductions/${language}/${book}`),
    ])
    const chapters = coverage?.chaptersByBook[String(book)] ?? []
    if (!coverage || !coverage.books.includes(book) || !chapters.length || !introduction) {
      throw notFound()
    }
    const document = introduction.introduction

    // The book's own words are quoted in the Bible being read when it is in the language of the
    // page, otherwise in the reference Bible of that language.
    const quoteVersion =
      version.language === language ? version.id : defaultBibleVersionId(language)
    const quoteVersification = bibleVersification(quoteVersion)
    const quoteKeys = document.why.quote
      ? Array.from(
          { length: Math.max(0, document.why.quote.end - document.why.quote.start + 1) },
          (_, index) =>
            convertVerseKeyToOne(
              formatVerseKey({
                book,
                chapter: document.why.quote!.chapter,
                verse: document.why.quote!.start + index,
              }),
              'org',
              quoteVersification
            )
        ).filter((key): key is string => Boolean(key))
      : []

    const [portraits, paintings, quoted] = await Promise.all([
      document.people.length || document.places.length || document.hero?.kind === 'place'
        ? reads.optional(readAtlasPortraitCatalog)
        : undefined,
      document.events.length || document.writing || document.hero?.kind === 'event'
        ? reads.queue(readTimelinePaintings)
        : undefined,
      quoteKeys.length
        ? reads.optional(() =>
            readResource<BibleVerseTextsDto>(`/v1/bibles/${quoteVersion}/verses`, {
              references: quoteKeys.join(','),
            })
          )
        : undefined,
    ])
    const quotePositions = quoteKeys.flatMap(key => {
      const ref = parseVerseKey(key)
      return ref && ref.book === book ? [{ chapter: ref.chapter, verse: ref.verse }] : []
    })
    const quoteText = (quoted?.verses ?? [])
      .map(verse => verse.text)
      .filter(hasVerseText)
      .map(quoteVerseText)
      .join(' ')

    return buildBibleIntroductionView({
      versionId: version.id,
      language,
      ...(gloss ? { gloss } : {}),
      book,
      document,
      chapters,
      books: coverage.canon.orderedBooks.filter(
        ordered =>
          coverage.books.includes(ordered) &&
          (coverage.chaptersByBook[String(ordered)]?.length ?? 0) > 0
      ),
      toPage: positionIn(version.id, book),
      portrait: (uniqueName, size) => {
        const entry = portraits?.entities[uniqueName]
        return entry ? entityPortraitUrl(uniqueName, entry.hash, size) : undefined
      },
      painting: (slug, size) => {
        const entry = paintings?.[slug]
        return entry ? timelinePaintingUrl(slug, entry.hash, size) : undefined
      },
      ...(quoteText
        ? {
            quote: {
              text: quoteText,
              versionId: quoteVersion,
              first: quotePositions[0],
              last: quotePositions[quotePositions.length - 1],
            },
          }
        : {}),
      incomplete: reads.incomplete,
    })
  })
