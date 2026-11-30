import type { BookIntroductionDocument } from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import { formatTimelineDates, timelineYearSpan } from '@bible-strong/resource-domain/timeline-dates'
import type { EntityPortraitSize } from '../atlas/atlasPortraits'
import { buildAtlasEntityPath } from '../atlas/atlasRoutes'
import { truncateText } from '../resources/editorialHtml'
import type { ResourceLanguage } from '../resources/publicSite'
import type { TimelinePaintingSize } from '../timeline/timelinePaintings'
import { buildTimelineEventPath, isTimelineSlug } from '../timeline/timelineRoutes'
import { bibleBookName } from './bibleBooks'
import { BIBLE_INTRODUCTION_MESSAGES } from './bibleIntroductionMessages'
import { personPlaceholder, PLACE_PLACEHOLDER } from './entityPlaceholders'
import { originalBookTitle, type OriginalBookTitle } from './bibleOriginalTitles'
import { buildBibleIntroductionPath, buildBiblePath, hasBibleIntroduction } from './bibleRoutes'

const DESCRIPTION_LENGTH = 155

/** The part of the Bible a book belongs to, whose colours open its introduction (as in the app). */
export type BiblePart =
  'pentateuch' | 'history' | 'poetry' | 'prophets' | 'gospels' | 'letters' | 'revelation'

export const bibleBookPart = (book: number): BiblePart => {
  if (book <= 5) return 'pentateuch'
  if (book <= 17) return 'history'
  if (book <= 22) return 'poetry'
  if (book <= 39) return 'prophets'
  if (book <= 43) return 'gospels'
  if (book <= 65) return 'letters'
  return 'revelation'
}

/** A position in a book: a chapter and a verse. */
export type BookPosition = { chapter: number; verse: number }

/** A chapter of the book, linked when the version being read has it. */
export type BibleIntroductionChapter = { label: string; path?: string }

export type BibleIntroductionPicture = { src: string; srcSet?: string }

type View = { claim: string; detail: string }

/** What the page of a Book introduction shows, its links and pictures already resolved. */
export type BibleIntroductionPageData = {
  kind: 'introduction'
  versionId: string
  language: ResourceLanguage
  /** The interlinear's gloss language, when the page is read from it. */
  gloss?: ResourceLanguage
  book: number
  bookName: string
  originalTitle?: OriginalBookTitle
  part: BiblePart
  chaptersLabel: string
  hero?: { picture: BibleIntroductionPicture; caption: string }
  lead: string
  genre?: {
    name: string
    lead: string
    read: string[]
    views?: View[]
    booksLabel: string
    books: { name: string; path?: string; current: boolean }[]
  }
  who: { short: string; text?: string; note?: string; views?: View[] }
  forWhom: { short: string; text: string }
  when: {
    short: string
    story: string
    /** Several understandings of the date, or the one the book allows. */
    views: View[]
    writing?: { label: string; path?: string; picture?: string }
  }
  why: {
    short: string
    text: string
    setting: string
    quote?: { text: string; reference: string; path?: string }
  }
  /** Each with its portrait, or the clay figure of its kind. */
  people: { name: string; path: string; picture: string }[]
  places: { name: string; path: string; picture: string }[]
  outline: {
    title: string
    summary: string
    /** The chapters of the stage: « 1–4 », or « 1:4 » in a book of one chapter. */
    range: string
    /** Its share of the book, for the bar drawn above the outline. */
    weight: number
    path?: string
  }[]
  outlineTitle: string
  events: {
    slug: string
    title: string
    dates: string
    path: string
    picture?: string
    chapter: BibleIntroductionChapter
    /** « about 40 years later », when the time between it and the event before counts. */
    gap?: string
  }[]
  themes: { title: string; text: string; chapters: BibleIntroductionChapter[] }[]
  reflection?: string
  start: { label: string; path: string }
  previous?: { book: number; name: string; path: string }
  next?: { book: number; name: string; path: string }
  description: string
  /**
   * A part of the page is missing because it could not be read. The page is shown as it is,
   * and the CDN is not asked to keep it.
   */
  incomplete?: true
}

export type BibleIntroductionInput = {
  versionId: string
  language: ResourceLanguage
  /** Read from the interlinear: the page links into it, with these glosses. */
  gloss?: ResourceLanguage
  book: number
  document: BookIntroductionDocument
  /** The chapters of the book in the version, in its numbering. */
  chapters: readonly number[]
  /** The books of the version, in canon order. */
  books: readonly number[]
  /** A position of the document (`org`) in the numbering of the version; none when it has none. */
  toPage?: (position: BookPosition) => BookPosition | undefined
  portrait?: (uniqueName: string, size: EntityPortraitSize) => string | undefined
  painting?: (slug: string, size: TimelinePaintingSize) => string | undefined
  /**
   * The verses where the book says why it was written, read in `versionId`, with where they
   * start and end in that Bible's numbering (the page's numbering when left out).
   */
  quote?: { text: string; versionId: string; first?: BookPosition; last?: BookPosition }
  incomplete?: boolean
}

const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/gu, (mark, key: string) =>
    key in values ? String(values[key]) : mark
  )

/** The chapters of each stage of the outline: from its start to the start of the next. */
export const outlineRanges = (
  outline: BookIntroductionDocument['outline'],
  lastChapter: number
): { from: number; to: number }[] =>
  outline.map((stage, index) => {
    const next = outline[index + 1]?.start
    const to = next ? (next.verse === 1 ? next.chapter - 1 : next.chapter) : lastChapter
    return { from: stage.start.chapter, to: Math.max(to, stage.start.chapter) }
  })

/**
 * The events in the order of time, dated for the reader, with the time between two events
 * when it counts: a gap of 40 years or more on a long span, of a year or more on a short one.
 */
export { timelineDateParts } from '@bible-strong/resource-domain/timeline-dates'

export const orderIntroductionEvents = (
  events: BookIntroductionDocument['events'],
  language: ResourceLanguage
) => {
  const ordered = events
    .map(event => ({ ...event, year: timelineYearSpan(event.dates)?.startYear ?? 0 }))
    .sort((left, right) => left.year - right.year)
  const first = ordered[0]?.year ?? 0
  const last = ordered[ordered.length - 1]?.year ?? 0
  const yearsLater = BIBLE_INTRODUCTION_MESSAGES[language].yearsLater
  return ordered.map((event, index) => {
    const previous = ordered[index - 1]
    const span = previous ? event.year - previous.year : 0
    const counts = previous && span >= 1 && (span >= 40 || last - first < 40)
    const years = span >= 100 ? Math.round(span / 10) * 10 : span
    return {
      ...event,
      dates: formatTimelineDates(event.dates, language),
      gap: counts ? fill(yearsLater, { years }) : undefined,
    }
  })
}

/** The page of a Book introduction, from its document and what the version has. */
export const buildBibleIntroductionView = ({
  versionId,
  language,
  gloss,
  book,
  document,
  chapters,
  books,
  toPage = position => position,
  portrait = () => undefined,
  painting = () => undefined,
  quote,
  incomplete,
}: BibleIntroductionInput): BibleIntroductionPageData => {
  const messages = BIBLE_INTRODUCTION_MESSAGES[language]
  const bookName = bibleBookName(book, language)
  const carried = new Set(chapters)
  const firstChapter = chapters[0] ?? 1
  const lastChapter = chapters[chapters.length - 1] ?? 1
  const hasOneChapter = chapters.length <= 1
  // A chapter or another introduction, in the reading the page was opened from.
  const reading = gloss ? { presentation: 'interlinear' as const, gloss } : {}
  const introductionPath = (other: number) =>
    buildBibleIntroductionPath({ versionId, book: other, gloss })

  /** A position of the document, linked in the version when it has its chapter. */
  const chapterLink = (position: BookPosition, label?: string): BibleIntroductionChapter => {
    const page = toPage(position)
    const shown = label ?? `${bookName} ${page?.chapter ?? position.chapter}`
    if (!page || !carried.has(page.chapter)) return { label: shown }
    const path = buildBiblePath({ versionId, ...reading, book, chapter: page.chapter })
    return { label: shown, path: page.verse > 1 ? `${path}#v${page.verse}` : path }
  }

  const views = (items: readonly { claim: string; grounds: string }[] | null | undefined) =>
    items?.length ? items.map(item => ({ claim: item.claim, detail: item.grounds })) : undefined

  // The stages are counted in the chapters of the version: a chapter it numbers otherwise
  // moves the stage's label with its link.
  const pageStarts = document.outline.map(stage => toPage(stage.start) ?? stage.start)
  const ranges = outlineRanges(
    document.outline.map((stage, index) => ({ ...stage, start: pageStarts[index]! })),
    lastChapter
  )
  const outline = document.outline.map((stage, index) => {
    const range = ranges[index]!
    const page = pageStarts[index]!
    return {
      title: stage.title,
      summary: stage.summary,
      range: hasOneChapter
        ? `${page.chapter}:${page.verse}`
        : range.from === range.to
          ? `${range.from}`
          : `${range.from}–${range.to}`,
      weight: range.to - range.from + 1,
      path: chapterLink(stage.start).path,
    }
  })

  const eventPath = (slug: string) =>
    isTimelineSlug(slug) ? buildTimelineEventPath(language, slug) : undefined
  const events = orderIntroductionEvents(document.events, language).flatMap((event, index) => {
    const path = eventPath(event.slug)
    if (!path) return []
    return [
      {
        slug: event.slug,
        title: event.title,
        dates: event.dates,
        path,
        // The first event is drawn large, the others small.
        picture: painting(event.slug, index === 0 ? 'w768' : 'w256'),
        chapter: chapterLink({ chapter: event.chapter, verse: 1 }),
        ...(event.gap ? { gap: event.gap } : {}),
      },
    ]
  })

  const heroPicture = (() => {
    const hero = document.hero
    if (!hero) return undefined
    const large = hero.kind === 'place' ? portrait(hero.id, 'w1254') : painting(hero.id, 'w1254')
    const middle = hero.kind === 'place' ? portrait(hero.id, 'w768') : painting(hero.id, 'w768')
    if (!large) return undefined
    return { src: large, ...(middle ? { srcSet: `${middle} 768w, ${large} 1254w` } : {}) }
  })()

  const quotePosition = document.why.quote
  const quoteFirst =
    quote?.first ??
    (quotePosition && toPage({ chapter: quotePosition.chapter, verse: quotePosition.start }))
  const quoteLast =
    quote?.last ??
    (quotePosition && toPage({ chapter: quotePosition.chapter, verse: quotePosition.end }))
  const quoteReference =
    quoteFirst &&
    `${bookName} ${quoteFirst.chapter}:${quoteFirst.verse}${
      quoteLast && quoteLast.chapter === quoteFirst.chapter && quoteLast.verse !== quoteFirst.verse
        ? `-${quoteLast.verse}`
        : ''
    }`

  const neighbour = (offset: -1 | 1) => {
    const introduced = books.filter(hasBibleIntroduction)
    const index = introduced.indexOf(book)
    const other = index < 0 ? undefined : introduced[index + offset]
    return other === undefined
      ? undefined
      : {
          book: other,
          name: bibleBookName(other, language),
          path: introductionPath(other),
        }
  }

  const genre = document.genre
  const writing = document.writing

  return {
    kind: 'introduction',
    versionId,
    language,
    ...(gloss ? { gloss } : {}),
    book,
    bookName,
    ...(originalBookTitle(book) ? { originalTitle: originalBookTitle(book) } : {}),
    part: bibleBookPart(book),
    chaptersLabel: fill(chapters.length === 1 ? messages.chaptersOne : messages.chaptersOther, {
      count: chapters.length,
    }),
    ...(heroPicture && document.hero
      ? { hero: { picture: heroPicture, caption: document.hero.label } }
      : {}),
    lead: document.lead,
    ...(genre
      ? {
          genre: {
            name: genre.name,
            lead: genre.lead,
            read: [...genre.read],
            ...(views(genre.views) ? { views: views(genre.views) } : {}),
            booksLabel: fill(
              genre.books.length === 1 ? messages.genreBooksOne : messages.genreBooksOther,
              { count: genre.books.length }
            ),
            books: genre.books.map(other => ({
              name: bibleBookName(other, language),
              current: other === book,
              ...(other !== book && hasBibleIntroduction(other) && books.includes(other)
                ? { path: introductionPath(other) }
                : {}),
            })),
          },
        }
      : {}),
    who: {
      short: document.who.short,
      ...(views(document.who.views)
        ? {
            views: views(document.who.views),
            ...(document.who.note ? { note: document.who.note } : {}),
          }
        : { text: document.who.text ?? document.who.note ?? '' }),
    },
    forWhom: { short: document.forWhom.short, text: document.forWhom.text },
    when: {
      short: document.when.short,
      story: document.when.story,
      views: document.when.views.map(view => ({ claim: view.claim, detail: view.detail })),
      ...(writing
        ? {
            writing: {
              label: `${messages.writing}${language === 'fr' ? ' : ' : ': '}${formatTimelineDates(
                writing.dates,
                language
              )} (${writing.title})`,
              ...(eventPath(writing.slug) ? { path: eventPath(writing.slug) } : {}),
              ...(painting(writing.slug, 'w768')
                ? { picture: painting(writing.slug, 'w768') }
                : {}),
            },
          }
        : {}),
    },
    why: {
      short: document.why.short,
      text: document.why.text,
      setting: document.why.setting,
      ...(quote && quoteReference && quoteFirst
        ? {
            quote: {
              text: quote.text,
              reference: `${quoteReference} (${quote.versionId})`,
              ...(quote.versionId === versionId && carried.has(quoteFirst.chapter)
                ? {
                    path: buildBiblePath({
                      versionId,
                      book,
                      chapter: quoteFirst.chapter,
                      passage: { startVerse: quoteFirst.verse },
                    }),
                  }
                : {}),
            },
          }
        : {}),
    },
    people: document.people.map(person => ({
      name: person.name,
      path: buildAtlasEntityPath(language, person.id),
      picture: portrait(person.id, 'w256') ?? personPlaceholder(person.id),
    })),
    places: document.places.map(place => ({
      name: place.name,
      path: buildAtlasEntityPath(language, place.id),
      picture: portrait(place.id, 'w768') ?? PLACE_PLACEHOLDER,
    })),
    outline,
    outlineTitle: fill(outline.length === 1 ? messages.outlineOne : messages.outlineOther, {
      count: outline.length,
    }),
    events,
    themes: document.themes.map(theme => ({
      title: theme.title,
      text: theme.text,
      chapters: theme.chapters
        .filter(chapter => chapter.book === book)
        .map(chapter => chapterLink({ chapter: chapter.chapter, verse: 1 })),
    })),
    ...(document.reflection ? { reflection: document.reflection } : {}),
    start: {
      label: fill(messages.start, { chapter: `${bookName} ${firstChapter}` }),
      path: buildBiblePath({ versionId, ...reading, book, chapter: firstChapter }),
    },
    ...(neighbour(-1) ? { previous: neighbour(-1) } : {}),
    ...(neighbour(1) ? { next: neighbour(1) } : {}),
    description: truncateText(`${bookName} — ${document.lead}`, DESCRIPTION_LENGTH),
    ...(incomplete ? { incomplete: true as const } : {}),
  }
}
