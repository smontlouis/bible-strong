import type {
  BibleChapterDto,
  BibleVersionCoverageDto,
} from '@bible-strong/resource-domain/contracts/bibleChapterContract'
import type { InterlinearBibleChapterDto } from '@bible-strong/resource-domain/contracts/interlinearBibleContract'
import type { StrongBibleChapterDto } from '@bible-strong/resource-domain/contracts/strongBibleContract'
import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { listCommentaries } from '../commentary/commentaryCatalog'
import { readCommentarySections } from '../commentary/commentaryChapter'
import { commentaryExcerpt, renderCommentaryHtml } from '../commentary/commentaryHtml'
import { listCommentaryLinks, type CommentaryLink } from '../commentary/commentaryLinks'
import { buildCommentarySectionPath } from '../commentary/commentaryRoutes'
import { readKidsStoriesOfChapter, type KidsStoryCard } from '../kids/kids.functions'
import { keptLikeAPage } from '../resources/keptLikeAPage'
import { truncateText } from '../resources/editorialHtml'
import { parseOsisReference } from '../resources/editorialLinks'
import { createPageReads } from '../resources/pageReads'
import type { ResourceLanguage } from '../resources/publicSite'
import { readResource } from '../resources/resourceApi'
import { bibleBookName } from './bibleBooks'
import {
  parseInlineCommentaries,
  placeCommentarySections,
  renderInlineComments,
  withInlineCommentaries,
  type InlineComment,
} from './bibleCommentaries'
import { renderBibleText, type BibleNote, type BibleTextMarker } from './bibleLayout'
import { bibleStrongLinks, type BibleStrongLink } from './bibleStrongLinks'
import { hasVerseText, quoteVerseText, VERSE_CONTEXT_SPAN } from './bibleVerseRules'
import { loadVerseStudy, type VerseStudyData } from './bibleVerseStudy'
import { createInstanceCache } from './instanceCache'
import {
  buildBiblePath,
  buildBibleVersePath,
  INTERLINEAR_VERSION_ID,
  parseBibleRoute,
  type BiblePassage,
  type BiblePresentation,
} from './bibleRoutes'
import {
  BIBLE_VERSIONS,
  bibleVersionCoversBook,
  bibleVersionPageLanguage,
  findBibleVersion,
} from './bibleVersions'

const DESCRIPTION_LENGTH = 155
// A comment shown in the text is cut to three lines by the page; this fills them.
const COMMENT_EXCERPT_LENGTH = 360
const COVERAGE_TTL_MS = 60 * 60 * 1000

type StrongSpans = StrongBibleChapterDto['verses'][number]['spans']
type InterlinearToken = InterlinearBibleChapterDto['verses'][number]['tokens'][number]

export type BibleChapterRef = { book: number; chapter: number }

export type { BibleStrongLink }

/** One aligned unit of an interlinear reading, in the order of the Bible being read. */
export type BibleInterlinearWord = {
  /** The words of the Bible being read; unaligned text has nothing else. */
  text: string
  /** The original words behind a translation phrase (reverse interlinear only). */
  original?: string
  transliteration?: string
  /** The meaning of an original word, in the page language (direct interlinear only). */
  gloss?: string
  strong: BibleStrongLink[]
}

/** A verse of an interlinear reading. */
export type BiblePageVerse = {
  number: number
  /** Section titles printed before the verse. */
  headings: string[]
  words: BibleInterlinearWord[]
  /** The comments read after the verse, when commentaries are shown in the text. */
  commentsHtml?: string
}

export type BiblePageData = {
  versionId: string
  presentation: BiblePresentation
  language: ResourceLanguage
  book: number
  chapter: number
  passage?: BiblePassage
  /** The gloss language of the interlinear presentation. */
  gloss?: ResourceLanguage
  /** The reading text of the text and Strong presentations, with its notes. */
  html?: string
  notes?: BibleNote[]
  /** The aligned verses of the interlinear presentations. */
  verses?: BiblePageVerse[]
  /** The books of the version, in canon order, with their number of chapters. */
  books: { book: number; chapters: number }[]
  /** The versions carrying this passage, which the version selector may link to. */
  versionIds: string[]
  /** The commentaries of the page language that comment this chapter. */
  commentaries: CommentaryLink[]
  /** The commentaries named in the address, which the links of the page keep. */
  commentaryChoice: string[]
  /** Those of them the page language has, shown in the text in this order. */
  inlineCommentaries: { id: string; title: string }[]
  /** The comments read before the first verse of an aligned reading. */
  commentsBeforeHtml?: string
  /** The stories told to children from this chapter. */
  kidsStories?: KidsStoryCard[]
  /** What a single verse read as text is studied with. */
  study?: BibleVerseStudy
  /**
   * A part of the page is missing because it could not be read, as opposed to not existing.
   * The page is shown as it is, and the CDN is not asked to keep it.
   */
  incomplete?: true
  previous?: BibleChapterRef
  next?: BibleChapterRef
  description: string
}

/** A verse and what its page gathers around it. */
export type BibleVerseStudy = VerseStudyData & {
  /** The verse as the Bible being read writes it. */
  text: string
  /** The verses read just before and just after, each a link to its own page. */
  context: {
    before: { verse: number; text: string; path: string }[]
    after: { verse: number; text: string; path: string }[]
  }
}

// Coverage only changes when a Bible is republished; one read per hour and server instance.
const cachedCoverage = createInstanceCache<BibleVersionCoverageDto>(COVERAGE_TTL_MS)

const readCoverage = (versionId: string): Promise<BibleVersionCoverageDto | undefined> =>
  cachedCoverage(versionId, () =>
    readResource<BibleVersionCoverageDto>(`/v1/bibles/${versionId}/coverage`)
  )

/** The books and chapters a version carries, read once per hour and server instance. */
export const readBibleCoverage = readCoverage

const orderedChapters = (coverage: BibleVersionCoverageDto): BibleChapterRef[] => {
  const covered = new Set(coverage.books)
  return coverage.canon.orderedBooks
    .filter(book => covered.has(book))
    .flatMap(book =>
      (coverage.chaptersByBook[String(book)] ?? []).map(chapter => ({ book, chapter }))
    )
}

/** Every chapter of a version, in canon order. */
export const listBibleChapters = async (versionId: string): Promise<BibleChapterRef[]> => {
  const coverage = await readCoverage(versionId)
  return coverage ? orderedChapters(coverage) : []
}

/**
 * The versions that really carry a passage. Numbering differs between canons, so the
 * coverage of each version decides; the testament a version announces is only the
 * fallback when its coverage cannot be read.
 */
const listVersionsCarrying = async (
  book: number,
  chapter: number,
  lastVerse: number | undefined,
  onUnreadable: () => void
): Promise<string[]> => {
  const carried = await Promise.all(
    BIBLE_VERSIONS.map(async version => {
      const coverage = await readCoverage(version.id).catch(() => {
        onUnreadable()
        return undefined
      })
      if (!coverage) return bibleVersionCoversBook(version, book)
      if (!coverage.chaptersByBook[String(book)]?.includes(chapter)) return false
      const verseCount = coverage.verseCountByBookChapter[`${book}-${chapter}`]
      return lastVerse === undefined || verseCount === undefined || lastVerse <= verseCount
    })
  )
  return BIBLE_VERSIONS.filter((_, index) => carried[index]).map(version => version.id)
}

/**
 * The Strong numbers printed after a tagged word, as in the study workspace. An original
 * word the translation left out has no text to follow and shows as a dot.
 */
const strongReferencesHtml = (links: readonly BibleStrongLink[], untranslated: boolean): string =>
  links
    .map(({ code, path, label }) => {
      return untranslated
        ? `<a class="strong-ref strong-ref--untranslated" href="${path}" data-strong="${code}" aria-label="${label}" title="${label}"></a>`
        : `<a class="strong-ref" href="${path}" data-strong="${code}">${label}</a>`
    })
    .join('')

/** Original words in reading order, each with its transliteration, gloss and entries. */
const directInterlinearWords = (
  text: string,
  tokens: readonly InterlinearToken[],
  language: ResourceLanguage
): BibleInterlinearWord[] =>
  [...tokens]
    .sort((left, right) => left.ordinal - right.ordinal)
    .map(token => ({
      text: text.slice(token.startOffset, token.startOffset + token.length),
      transliteration: token.segments.map(segment => segment.transliteration).join(''),
      gloss: token.segments
        .map(segment => segment.gloss)
        .filter(Boolean)
        .join(' '),
      strong: token.segments.flatMap(segment => bibleStrongLinks(segment.identities, language)),
    }))

type OriginalToken = { form: string; transliteration: string }

/** A translation in its own order, each tagged phrase above the original words behind it. */
const reverseInterlinearWords = (
  text: string,
  spans: StrongSpans,
  originals: ReadonlyMap<number, OriginalToken>,
  language: ResourceLanguage
): BibleInterlinearWord[] => {
  const words: BibleInterlinearWord[] = []
  let position = 0
  const pushPlain = (end: number) => {
    const plain = text.slice(position, end).trim()
    if (plain) words.push({ text: plain, strong: [] })
  }
  for (const span of [...spans].sort((left, right) => left.startOffset - right.startOffset)) {
    const end = span.startOffset + span.length
    if (span.startOffset < position || end > text.length) continue
    pushPlain(span.startOffset)
    const aligned = (span.stepTokenIds ?? []).flatMap(id => originals.get(id) ?? [])
    words.push({
      text: text.slice(span.startOffset, end),
      original: aligned.map(token => token.form).join(' ') || undefined,
      transliteration: aligned.map(token => token.transliteration).join(' ') || undefined,
      strong: bibleStrongLinks(span.identities, language),
    })
    position = end
  }
  pushPlain(text.length)
  return words
}

export type BibleVersionPageData = {
  versionId: string
  language: ResourceLanguage
  /** The books of the version, in canon order, with the chapters it carries. */
  books: { book: number; chapters: number[] }[]
}

export const loadBibleVersionPage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { version: string }) => data)
  .handler(async ({ data }): Promise<BibleVersionPageData> => {
    const version = findBibleVersion(data.version)
    const coverage = version && (await readCoverage(version.id))
    if (!version || !coverage) throw notFound()
    const covered = new Set(coverage.books)
    return {
      versionId: version.id,
      language: bibleVersionPageLanguage(version),
      books: coverage.canon.orderedBooks
        .filter(book => covered.has(book))
        .map(book => ({ book, chapters: [...(coverage.chaptersByBook[String(book)] ?? [])] }))
        .filter(entry => entry.chapters.length > 0),
    }
  })

const versesByNumber = <Verse extends { number: number }>(
  verses: readonly Verse[] | undefined
): Map<number, Verse> => new Map((verses ?? []).map(verse => [verse.number, verse]))

export const loadBiblePage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { path: string; commentary?: string }) => data)
  .handler(async ({ data }): Promise<BiblePageData> => {
    const route = parseBibleRoute(data.path)
    if (!route) throw notFound()
    const { version, presentation, book, chapter, passage, gloss } = route
    const language = bibleVersionPageLanguage(version, gloss)

    const coverage = await readCoverage(version.id)
    const chapters = coverage?.chaptersByBook[String(book)] ?? []
    if (!coverage || !coverage.books.includes(book) || !chapters.includes(chapter)) throw notFound()

    const lastVerse = passage?.endVerse ?? passage?.startVerse
    const chapterPath = `/books/${book}/chapters/${chapter}`
    const aligned = presentation === 'reverse-interlinear' || presentation === 'interlinear'
    // The reader's choice is kept whole in the links of the page; the text shows the
    // commentaries of that choice the page language has.
    const commentaryChoice = parseInlineCommentaries(data.commentary)
    const inlineCommentaries = listCommentaries(language).filter(commentary =>
      commentaryChoice.includes(commentary.id)
    )
    // What the page shows beside its text is read a few reads at a time, and a part that
    // cannot be read is left out; the page then knows it is incomplete.
    const reads = createPageReads()
    const textRead = reads.queue(() =>
      readResource<BibleChapterDto>(`/v1/bibles/${version.id}${chapterPath}`)
    )
    const versionsCarrying = listVersionsCarrying(book, chapter, lastVerse, reads.missed)
    const commentaryLinks = listCommentaryLinks(language, { book, chapter }, reads.missed)

    // A single verse read as text is a page of its own: its words, the passages it is read
    // with and how the commentaries begin on it. It quotes the commentaries itself.
    const studiedVerse =
      presentation === 'text' && passage && passage.endVerse === undefined
        ? passage.startVerse
        : undefined
    const loadStudy = (verse: number) =>
      loadVerseStudy({
        reads,
        language,
        versionId: version.id,
        verse: { book, chapter, verse },
        verseText: textRead.then(
          found => found?.verses.find(candidate => candidate.number === verse)?.text ?? '',
          () => ''
        ),
        carrying: versionsCarrying,
        commenting: commentaryLinks,
      })
    // The study does not wait for the chapter: its reads leave with it. A verse the coverage
    // puts past the end of the chapter is most likely not a page, and reads nothing yet.
    const verseCount = coverage.verseCountByBookChapter[`${book}-${chapter}`]
    const earlyStudy =
      studiedVerse !== undefined && (verseCount === undefined || studiedVerse <= verseCount)
        ? loadStudy(studiedVerse)
        : undefined
    // The study is awaited once the passage is known to exist; until then nothing listens
    // to it, and a rejection must not be taken for an unhandled one.
    earlyStudy?.catch(() => undefined)

    const [
      text,
      strong,
      interlinear,
      originalText,
      versionIds,
      commentaries,
      kidsStories,
      ...commentarySections
    ] = await Promise.all([
      textRead,
      presentation === 'strong' || presentation === 'reverse-interlinear'
        ? readResource<StrongBibleChapterDto>(`/v1/strong-bibles/${version.id}${chapterPath}`)
        : undefined,
      aligned
        ? readResource<InterlinearBibleChapterDto>(
            `/v1/interlinear-bibles/${INTERLINEAR_VERSION_ID}/languages/${language}${chapterPath}`
          )
        : undefined,
      // The reverse interlinear quotes the original forms from the original-language Bible.
      presentation === 'reverse-interlinear'
        ? readResource<BibleChapterDto>(`/v1/bibles/${INTERLINEAR_VERSION_ID}${chapterPath}`)
        : undefined,
      versionsCarrying,
      commentaryLinks,
      // A chapter leads to the stories told to children from it; a passage stays on its own.
      passage
        ? undefined
        : reads.optional(() => readKidsStoriesOfChapter(language, { book, chapter })),
      // A commentary that says nothing here, or cannot be read, leaves the text as it is.
      ...inlineCommentaries.map(commentary =>
        readCommentarySections(commentary, language, { book, chapter }).catch(() => {
          reads.missed()
          return []
        })
      ),
    ])
    if (!text) throw notFound()

    const selected = passage
      ? text.verses.filter(
          verse => verse.number >= passage.startVerse && verse.number <= (lastVerse ?? 0)
        )
      : text.verses
    if (
      passage &&
      (!selected.some(verse => verse.number === passage.startVerse) ||
        !selected.some(verse => verse.number === lastVerse))
    ) {
      throw notFound()
    }
    // A verse the Bible numbers and leaves blank is not a page, in any reading mode: its
    // address answers like the one of a verse the Bible does not have.
    if (passage && passage.endVerse === undefined && !hasVerseText(selected[0]?.text)) {
      throw notFound()
    }

    const spansByVerse = versesByNumber(strong?.verses)
    const tokensByVerse = versesByNumber(interlinear?.verses)
    const originalTextByVerse = versesByNumber(originalText?.verses)
    const originals = new Map<number, OriginalToken>(
      (interlinear?.verses ?? []).flatMap(verse => {
        const verseText = originalTextByVerse.get(verse.number)?.text ?? ''
        return verse.tokens.map(
          token =>
            [
              token.id,
              {
                form: verseText.slice(token.startOffset, token.startOffset + token.length),
                transliteration: token.segments.map(segment => segment.transliteration).join(''),
              },
            ] as const
        )
      })
    )

    const studied = studiedVerse === undefined ? undefined : selected[0]
    const contextVerse = ({ number, text: verseText }: { number: number; text: string }) => ({
      verse: number,
      text: quoteVerseText(verseText),
      path: withInlineCommentaries(
        buildBibleVersePath({ versionId: version.id, book, chapter, verse: number }),
        commentaryChoice
      ),
    })
    const study: BibleVerseStudy | undefined = studied && {
      ...(await (earlyStudy ?? loadStudy(studied.number))),
      text: quoteVerseText(studied.text),
      context: {
        // A verse left blank has nothing to quote and no page to lead to.
        before: text.verses
          .filter(
            verse =>
              verse.number < studied.number &&
              verse.number >= studied.number - VERSE_CONTEXT_SPAN &&
              hasVerseText(verse.text)
          )
          .map(contextVerse),
        after: text.verses
          .filter(
            verse =>
              verse.number > studied.number &&
              verse.number <= studied.number + VERSE_CONTEXT_SPAN &&
              hasVerseText(verse.text)
          )
          .map(contextVerse),
      },
    }

    const comments = (studied ? [] : inlineCommentaries).flatMap((commentary, index) =>
      (commentarySections[index] ?? []).flatMap((section): InlineComment[] => {
        const excerpt = commentaryExcerpt(
          renderCommentaryHtml(section.content, { language }),
          COMMENT_EXCERPT_LENGTH
        )
        return excerpt
          ? [
              {
                commentary: commentary.id,
                title: commentary.title,
                section: section.slug,
                startVerse: section.startVerse,
                endVerse: section.endVerse,
                path: buildCommentarySectionPath(
                  { language, resource: commentary.id, book, chapter },
                  section.slug
                ),
                excerpt,
              },
            ]
          : []
      })
    )
    const commentsByVerse = new Map(
      [
        ...placeCommentarySections(
          comments,
          selected.map(verse => verse.number)
        ),
      ].map(([verse, placed]) => [verse, renderInlineComments(placed, language)])
    )

    const all = orderedChapters(coverage)
    const index = all.findIndex(ref => ref.book === book && ref.chapter === chapter)

    return {
      versionId: version.id,
      presentation,
      language,
      book,
      chapter,
      passage,
      gloss,
      ...(aligned
        ? {
            commentsBeforeHtml: commentsByVerse.get(0),
            verses: selected.map(verse => ({
              number: verse.number,
              commentsHtml: commentsByVerse.get(verse.number),
              // A passage is quoted on its own; section titles belong to the chapter reading.
              headings: passage ? [] : verse.presentation.headings.map(heading => heading.text),
              words:
                presentation === 'interlinear'
                  ? directInterlinearWords(
                      verse.text,
                      tokensByVerse.get(verse.number)?.tokens ?? [],
                      language
                    )
                  : reverseInterlinearWords(
                      verse.text,
                      spansByVerse.get(verse.number)?.spans ?? [],
                      originals,
                      language
                    ),
            })),
          }
        : renderBibleText(selected, {
            blocksAfterVerse: commentsByVerse,
            // A verse number leads to the verse page read as text, from any mode: a verse
            // in a study mode is not indexed, and each one linked from here was crawled.
            verseHref: verse =>
              withInlineCommentaries(
                buildBibleVersePath({ versionId: version.id, book, chapter, verse }),
                commentaryChoice
              ),
            verseLabel: verse => `${bibleBookName(book, language)} ${chapter}:${verse}`,
            // A cross-reference stays in the version being read, when it carries the passage.
            // A verse leads to its page; a range is read in its chapter, from its first verse:
            // a range has no page worth indexing, and the chapter shows it with what surrounds it.
            referenceHref: osisReference => {
              const reference = parseOsisReference(osisReference)
              if (!reference?.chapter) return undefined
              if (!coverage.chaptersByBook[String(reference.book)]?.includes(reference.chapter)) {
                return undefined
              }
              const isRange = reference.verse !== undefined && reference.endVerse !== undefined
              const path = buildBiblePath({
                versionId: version.id,
                book: reference.book,
                chapter: reference.chapter,
                passage:
                  reference.verse === undefined || isRange
                    ? undefined
                    : { startVerse: reference.verse },
              })
              return withInlineCommentaries(
                isRange ? `${path}#v${reference.verse}` : path,
                commentaryChoice
              )
            },
            includeHeadings: !passage,
            // The Strong presentation prints the Strong numbers of every tagged word.
            markersByVerse:
              presentation === 'strong'
                ? new Map(
                    [...spansByVerse].map(([verse, { spans }]) => [
                      verse,
                      spans.map((span): BibleTextMarker => ({
                        offset: span.startOffset + span.length,
                        html: strongReferencesHtml(
                          bibleStrongLinks(span.identities, language),
                          span.length === 0
                        ),
                      })),
                    ])
                  )
                : undefined,
          })),
      books: coverage.canon.orderedBooks
        .filter(orderedBook => coverage.books.includes(orderedBook))
        .map(orderedBook => ({
          book: orderedBook,
          chapters: coverage.chaptersByBook[String(orderedBook)]?.length ?? 0,
        })),
      versionIds,
      commentaries,
      commentaryChoice,
      inlineCommentaries: inlineCommentaries.map(({ id, title }) => ({ id, title })),
      ...(kidsStories?.length ? { kidsStories } : {}),
      study,
      incomplete: reads.incomplete || undefined,
      previous: index > 0 ? all[index - 1] : undefined,
      next: index >= 0 ? all[index + 1] : undefined,
      description: truncateText(
        `${bibleBookName(book, language)} ${chapter}${
          passage ? `:${passage.startVerse}${passage.endVerse ? `-${passage.endVerse}` : ''}` : ''
        } (${version.id}) — ${selected.map(verse => verse.text).join(' ')}`,
        DESCRIPTION_LENGTH
      ),
    }
  })
