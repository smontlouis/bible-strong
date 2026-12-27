import { useEffect } from 'react'
import { trackAnalyticsEvent } from '~helpers/analytics'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import type { Book } from '~assets/bible_versions/books-desc'
import { getPassageMediaForBook } from '~features/bible/passageMedia'
import { getEntityPortraitUri } from '~features/lexique/entityPortraits'
import { useEntityPortraitCatalog } from '~features/lexique/entityPortraitManifest'
import {
  getEntityPortraitLocalUri,
  useEntityPortraitLocalHashes,
} from '~features/lexique/entityPortraitPack'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { getTimelinePaintingUri } from '~features/timeline/timelinePaintings'
import { useTimelinePaintings } from '~features/timeline/useTimelinePaintings'
import { getOriginalBookTitle } from '~helpers/originalBookTitles'
import useLanguage from '~helpers/useLanguage'
import { getBiblePart, getBiblePartColors } from '~themes/bibleBookColors'
import { useTheme } from '~themes/ThemeProvider'
import {
  getOutlineRanges,
  orderBookIntroductionEvents,
  type BookIntroductionLabels,
  type BookIntroductionView,
} from './bookIntroductionView'
import { useBookIntroduction } from './useBookIntroduction'

// The original title of the book whatever Bible is read: Hebrew for the Old Testament, Greek
// for the New (the app's own titles, those its Hebrew and Greek Bibles show).
const ORIGINAL_TITLE_VERSIONS = { old: 'BHS', new: 'SBLGNT' } as const

/**
 * The page of a Book introduction (ADR-0121): the document of the book in the reader's language,
 * with its pictures resolved here, since the web view cannot read the device's catalogs: portraits
 * and place paintings by unique name (ADR-0089), timeline paintings by event (ADR-0096).
 */
export const useBookIntroductionView = (
  book: Book,
  version: string,
  enabled: boolean
): BookIntroductionView | undefined => {
  const { t } = useTranslation()
  const language = useLanguage() === 'fr' ? 'fr' : 'en'
  const theme = useTheme()
  const resources = useResourceAccess()
  const query = useBookIntroduction(book.Numero, language, enabled)
  const portraitCatalog = useEntityPortraitCatalog()
  const localPortraitHashes = useEntityPortraitLocalHashes()
  // The catalog of paintings is read again only while an introduction is shown.
  const { paintings } = useTimelinePaintings({ refresh: enabled })
  const document = query.data ?? undefined
  const quote = document?.why.quote
  // Only the verses quoted, in the reader's Bible: a few verses, not their chapter.
  const quoteKeys = quote
    ? Array.from(
        { length: Math.max(0, quote.end - quote.start + 1) },
        (_, index) => `${book.Numero}-${quote.chapter}-${quote.start + index}`
      )
    : []
  const quoteQuery = useQuery({
    queryKey: ['book-introduction-quote', version, quoteKeys],
    queryFn: () => resources.bibleContent.loadVerseTexts({ version, verseKeys: quoteKeys }),
    enabled: enabled && quoteKeys.length > 0,
    staleTime: Infinity,
  })

  const loaded = enabled && !!document
  useEffect(() => {
    if (loaded) void trackAnalyticsEvent('book_intro_opened', { book: book.Numero })
  }, [loaded, book.Numero])

  if (!enabled) return undefined
  const bookName = t(book.Nom)
  const labels: BookIntroductionLabels = {
    kicker: t('bookIntroduction.kicker'),
    // Hermes has no Intl.PluralRules: the form is chosen here, as elsewhere in the app.
    chapters: t(`bookIntroduction.chapters_${book.Chapitres === 1 ? 'one' : 'other'}`, {
      count: book.Chapitres,
    }),
    who: t('bookIntroduction.who'),
    forWhom: t('bookIntroduction.forWhom'),
    when: t('bookIntroduction.when'),
    why: t('bookIntroduction.why'),
    understandings: t('bookIntroduction.understandings'),
    storyTime: t('bookIntroduction.storyTime'),
    setting: t('bookIntroduction.setting'),
    ownWords: t('bookIntroduction.ownWords'),
    writing: t('bookIntroduction.writing'),
    people: t('bookIntroduction.people'),
    places: t('bookIntroduction.places'),
    outline: t(`bookIntroduction.outline_${document?.outline.length === 1 ? 'one' : 'other'}`, {
      count: document?.outline.length ?? 0,
    }),
    watch: t('bookIntroduction.watch'),
    timeline: t('bookIntroduction.timeline'),
    timelineSubtitle: t('bookIntroduction.timelineSubtitle'),
    timelineBackToWhen: t('bookIntroduction.timelineBackToWhen'),
    yearsLater: t('bookIntroduction.yearsLater', { years: '{years}' }),
    themes: t('bookIntroduction.themes'),
    transmission: t('bookIntroduction.transmission'),
    transmissionEarliest: t('bookIntroduction.transmissionEarliest'),
    transmissionCanon: t('bookIntroduction.transmissionCanon'),
    transmissionStatus: {
      received: t('bookIntroduction.transmissionReceived'),
      disputed: t('bookIntroduction.transmissionDisputed'),
      absent: t('bookIntroduction.transmissionAbsent'),
      read: t('bookIntroduction.transmissionRead'),
    },
    reflection: t('bookIntroduction.reflection'),
    askStrobi: t('bookIntroduction.askStrobi'),
    start: t('bookIntroduction.start', { chapter: `${bookName} 1` }),
    retry: t('bible.error.retry'),
    failed: t('bookIntroduction.failed'),
    missing: t('bookIntroduction.missing'),
  }
  const bookNumber = book.Numero
  // A retry shows the page loading again, not the failure it answers.
  if (query.isPending || (query.isError && query.isFetching))
    return { status: 'loading', labels, bookName, book: bookNumber }
  if (query.isError) return { status: 'failed', labels, bookName, book: bookNumber }
  if (!document) return { status: 'missing', labels, bookName, book: bookNumber }

  const portrait = (uniqueName: string, size: 'w256' | 'w768' | 'w1254') => {
    const entry = portraitCatalog?.entities[uniqueName]
    if (!entry) return null
    return !__DEV__ && size === 'w256' && localPortraitHashes.has(entry.hash)
      ? getEntityPortraitLocalUri(entry.hash, 'w256')
      : getEntityPortraitUri(uniqueName, entry.hash, size)
  }
  const painting = (slug: string, size: 'w768' | 'w1254') => {
    const entry = paintings?.[slug]
    return entry ? getTimelinePaintingUri(slug, entry.hash, size) : null
  }
  const quoteVerses = quoteKeys.flatMap(key => {
    const text = quoteQuery.data?.[key]
    return text ? [text] : []
  })
  const colors = getBiblePartColors(getBiblePart(book.Numero), theme)

  return {
    status: 'ready',
    labels,
    bookName,
    book: book.Numero,
    chapters: book.Chapitres,
    originalTitle: getOriginalBookTitle(
      book.Numero,
      book.Numero <= 39 ? ORIGINAL_TITLE_VERSIONS.old : ORIGINAL_TITLE_VERSIONS.new
    ),
    partLabel: t(`bibleAudio.part.${getBiblePart(book.Numero)}`),
    colors: { ground: colors.ground, ink: colors.ink, accent: colors.accent },
    hero: document.hero
      ? {
          picture:
            document.hero.kind === 'place'
              ? portrait(document.hero.id, 'w1254')
              : painting(document.hero.id, 'w1254'),
          caption: document.hero.label,
        }
      : null,
    document,
    people: document.people.map(person => ({ ...person, picture: portrait(person.id, 'w256') })),
    places: document.places.map(place => ({ ...place, picture: portrait(place.id, 'w768') })),
    events: orderBookIntroductionEvents(document.events, language, slug => painting(slug, 'w768')),
    writing: document.writing
      ? {
          title: document.writing.title,
          dates: orderBookIntroductionEvents(
            [{ ...document.writing, chapter: 1 }],
            language,
            () => null
          )[0]!.dates,
          picture: painting(document.writing.slug, 'w768'),
        }
      : null,
    videos: getPassageMediaForBook(book.Numero, language).map(media => ({
      title: media.title,
      detail: `${media.attributionLabel} · ${Math.round(media.durationSeconds / 60)} min`,
      thumbnail: media.thumbnailUrl,
      url: media.sourceUrl,
      media,
    })),
    quote:
      quote && quoteVerses.length
        ? {
            text: quoteVerses.join(' '),
            reference: `${bookName} ${quote.chapter}`,
          }
        : null,
    firstChapterLabel: `${bookName} 1`,
  }
}

export { getOutlineRanges }
