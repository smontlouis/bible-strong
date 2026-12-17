// Shared by the native reader and the Bible DOM: no React Native import here.
import type { BookIntroductionDocument } from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import { formatTimelineDates, timelineYearSpan } from '@bible-strong/resource-domain/timeline-dates'
import type { ResolvedPassageMedia } from '~features/bible/passageMedia'

/** A picture the page shows, or none: offline, or without a painting, it keeps its colour. */
export type BookIntroductionPicture = string | null

export type BookIntroductionVideo = {
  title: string
  detail: string
  thumbnail?: string
  url: string
  /** The video as the reader's player plays it, over the page. */
  media: ResolvedPassageMedia
}

export type BookIntroductionLabels = {
  kicker: string
  chapters: string
  who: string
  forWhom: string
  when: string
  why: string
  understandings: string
  storyTime: string
  setting: string
  ownWords: string
  writing: string
  people: string
  places: string
  outline: string
  watch: string
  timeline: string
  timelineSubtitle: string
  timelineBackToWhen: string
  /** « environ {years} ans plus tard », with `{years}` to fill. */
  yearsLater: string
  themes: string
  transmission: string
  transmissionEarliest: string
  transmissionCanon: string
  transmissionStatus: Record<'received' | 'disputed' | 'absent' | 'read', string>
  reflection: string
  askStrobi: string
  start: string
  retry: string
  failed: string
  missing: string
}

/** What the page of a Book introduction draws (ADR-0121), its pictures already resolved. */
export type BookIntroductionView =
  | {
      status: 'loading' | 'failed' | 'missing'
      labels: BookIntroductionLabels
      bookName: string
      book: number
    }
  | {
      status: 'ready'
      labels: BookIntroductionLabels
      bookName: string
      book: number
      chapters: number
      originalTitle?: { title: string; lang: string; dir: 'rtl' | 'ltr' } | null
      partLabel: string
      colors: { ground: string; ink: string; accent: string }
      hero: { picture: BookIntroductionPicture; caption: string } | null
      document: BookIntroductionDocument
      people: { id: string; name: string; picture: BookIntroductionPicture }[]
      places: { id: string; name: string; picture: BookIntroductionPicture }[]
      /** The events in the order of time, with their dates written for the reader. */
      events: {
        slug: string
        title: string
        dates: string
        year: number
        chapter: number
        picture: BookIntroductionPicture
      }[]
      writing: { title: string; dates: string; picture: BookIntroductionPicture } | null
      videos: BookIntroductionVideo[]
      /** The book's own words on its purpose, in the reader's Bible, when it says so. */
      quote: { text: string; reference: string } | null
      /** The first chapter, where the page leads: « Jean 1 ». */
      firstChapterLabel: string
      /** « Pour méditer » opens Strobi on its question, for whoever sees the assistant. */
      askStrobi?: boolean
    }

/** The events of an introduction, in the order of time, dated for the reader. */
export const orderBookIntroductionEvents = (
  events: BookIntroductionDocument['events'],
  language: 'fr' | 'en',
  picture: (slug: string) => BookIntroductionPicture
) =>
  events
    .map(event => ({
      slug: event.slug,
      title: event.title,
      dates: formatTimelineDates(event.dates, language),
      year: timelineYearSpan(event.dates)?.startYear ?? 0,
      chapter: event.chapter,
      picture: picture(event.slug),
    }))
    .sort((left, right) => left.year - right.year)

/** The chapter range of each stage of the outline: from its start to the start of the next. */
export const getOutlineRanges = (outline: BookIntroductionDocument['outline'], chapters: number) =>
  outline.map((stage, index) => {
    const next = outline[index + 1]?.start
    const to = next ? (next.verse === 1 ? next.chapter - 1 : next.chapter) : chapters
    return { from: stage.start.chapter, to: Math.max(to, stage.start.chapter) }
  })

/**
 * The overviews of a book open its introduction, which the reader goes through between two books:
 * its first chapter then keeps them small (ADR-0121). With the introductions turned off between
 * books, the first chapter still shows them in full.
 */
export const keepsBookOverviewsSmall = ({
  bookIntroductions,
  book,
  chapter,
}: {
  bookIntroductions: boolean
  book: number
  chapter: number
}) => bookIntroductions && chapter === 1 && book >= 1 && book <= 66

/** What the chapter menu offers that a Book introduction is not: a bookmark and an export. */
const CHAPTER_ONLY_MENU_ACTIONS = new Set(['bookmark', 'export'])

/** The chapter menu, without what acts on a chapter while an introduction is shown (ADR-0121). */
export const getBookIntroductionMenuActions = <Action extends { id?: string }>(
  isIntroduction: boolean,
  actions: Action[]
): Action[] =>
  isIntroduction
    ? actions.filter(action => !action.id || !CHAPTER_ONLY_MENU_ACTIONS.has(action.id))
    : actions
