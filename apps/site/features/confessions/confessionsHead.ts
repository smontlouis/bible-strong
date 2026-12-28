import { CONTENT_OG_LOCALES, type ContentLanguage } from '../resources/contentLanguages'
import { truncateText } from '../resources/editorialHtml'
import { absoluteSiteUrl } from '../resources/publicSite'
import { buildResourceHead, type Breadcrumb } from '../resources/resourceHead'
import { shareCardExcerpt } from '../share/shareCardText'
import type {
  ComparePageData,
  ConfessionsHomePageData,
  DoctrinePageData,
  TraditionPageData,
} from './confessions.functions'
import {
  buildComparePath,
  buildConfessionsPath,
  CONFESSIONS_INDEXED_LANGUAGES,
  isConfessionsLanguageIndexed,
} from './confessionsRoutes'
import { CONFESSIONS_MESSAGES, fillConfessions } from './messages'

const DESCRIPTION_LENGTH = 155

const PUBLISHER = {
  '@type': 'Organization',
  name: 'Bible Strong',
  url: absoluteSiteUrl('/'),
  logo: absoluteSiteUrl('/images/icon-144.png'),
}

/** The path leading to a page: the section, then the page itself. */
export const confessionsBreadcrumbs = (language: ContentLanguage, label: string): Breadcrumb[] => [
  { label: CONFESSIONS_MESSAGES[language].title, path: buildConfessionsPath(language) },
  { label },
]

/**
 * These two names are proper nouns wherever they stand; the others are common nouns inside a
 * sentence, but in English and German, which write them with a capital.
 */
const PROPER_NAMES = new Set(['tj', 'lds'])
const nameInSentence = (language: ContentLanguage, { id, name }: { id: string; name: string }) =>
  PROPER_NAMES.has(id) || !['fr', 'es', 'nl'].includes(language)
    ? name
    : name.charAt(0).toLowerCase() + name.slice(1)

const confessionsHead = ({
  language,
  languagePaths,
  description,
  indexable = true,
  ...page
}: {
  indexable?: boolean
  shareCard: Parameters<typeof buildResourceHead>[0]['shareCard']
} & Pick<ConfessionsHomePageData, 'language' | 'languagePaths'> &
  Pick<
    Parameters<typeof buildResourceHead>[0],
    'title' | 'description' | 'path' | 'breadcrumbs' | 'structuredData' | 'ogType'
  >) => {
  const indexed = indexable && isConfessionsLanguageIndexed(language)
  return buildResourceHead({
    ...page,
    description: truncateText(description, DESCRIPTION_LENGTH),
    language: language === 'fr' ? 'fr' : 'en',
    ogLocale: CONTENT_OG_LOCALES[language],
    // A page kept out of the search engines is nobody's alternate.
    alternates: indexed
      ? Object.fromEntries(
          CONFESSIONS_INDEXED_LANGUAGES.map(other => [other, languagePaths[other]])
        )
      : undefined,
    defaultLanguage: 'en',
    indexable: indexed,
  })
}

const article = (
  language: ContentLanguage,
  path: string,
  headline: string,
  description: string
) => ({
  '@context': 'https://schema.org',
  '@type': 'Article',
  '@id': absoluteSiteUrl(path),
  url: absoluteSiteUrl(path),
  mainEntityOfPage: absoluteSiteUrl(path),
  headline,
  description,
  inLanguage: language,
  isAccessibleForFree: true,
  author: PUBLISHER,
  publisher: PUBLISHER,
})

export const buildConfessionsHomeHead = (page: ConfessionsHomePageData) => {
  const { language, traditions, groups } = page
  const messages = CONFESSIONS_MESSAGES[language]
  const path = buildConfessionsPath(language)
  const description = fillConfessions(messages.homeDescription, {
    doctrines: page.doctrineCount,
    traditions: traditions.length,
  })
  return confessionsHead({
    ...page,
    title: messages.homeHeadTitle,
    description,
    path,
    ogType: 'website',
    shareCard: { kind: 'title', title: messages.title, excerpt: messages.lead },
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': absoluteSiteUrl(path),
        url: absoluteSiteUrl(path),
        name: messages.title,
        description,
        inLanguage: language,
        isAccessibleForFree: true,
        publisher: PUBLISHER,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: page.doctrineCount,
          itemListElement: groups
            .flatMap(({ doctrines }) => doctrines)
            .map((doctrine, at) => ({
              '@type': 'ListItem',
              position: at + 1,
              url: absoluteSiteUrl(doctrine.path),
              name: doctrine.title,
            })),
        },
      },
    ],
  })
}

export const buildDoctrineHead = (page: DoctrinePageData) => {
  const { language, path, name, question } = page
  const messages = CONFESSIONS_MESSAGES[language]
  const title = fillConfessions(messages.doctrineHeadTitle, { title: name })
  const description = fillConfessions(messages.doctrineDescription, { question })
  return confessionsHead({
    ...page,
    title,
    description,
    breadcrumbs: confessionsBreadcrumbs(language, name),
    shareCard: {
      kind: 'title',
      kicker: messages.title,
      title: page.title,
      excerpt: shareCardExcerpt(question, false),
    },
    structuredData: [article(language, path, title, description)],
  })
}

export const buildTraditionHead = (page: TraditionPageData) => {
  const { language, path, name } = page
  const messages = CONFESSIONS_MESSAGES[language]
  const title = fillConfessions(messages.traditionHeadTitle, {
    name: nameInSentence(language, page),
  })
  const description = fillConfessions(messages.traditionDescription, {
    description: page.description,
    count: page.shared.length + page.own.length,
  })
  return confessionsHead({
    ...page,
    title,
    description,
    breadcrumbs: confessionsBreadcrumbs(language, name),
    shareCard: {
      kind: 'title',
      kicker: messages.title,
      title: name,
      excerpt: shareCardExcerpt(page.description, false),
    },
    structuredData: [article(language, path, title, description)],
  })
}

/** The bare page is offered to the search engines; those of the 55 pairs, much alike, are not. */
export const buildCompareHead = (page: ComparePageData) => {
  const { language, selected, comparison } = page
  const messages = CONFESSIONS_MESSAGES[language]
  return confessionsHead({
    ...page,
    title: comparison
      ? `${comparison.a.name} – ${comparison.b.name} | ${messages.title}`
      : messages.compareHeadTitle,
    description: messages.compareLead,
    path: buildComparePath(language, selected),
    indexable: !selected.a && !selected.b,
    breadcrumbs: confessionsBreadcrumbs(language, messages.compareTitle),
    ogType: 'website',
    shareCard: {
      kind: 'title',
      kicker: messages.title,
      title: comparison ? `${comparison.a.name} – ${comparison.b.name}` : messages.compareTitle,
      ...(comparison
        ? {}
        : { excerpt: shareCardExcerpt(messages.compareLead, false) }),
    },
    structuredData: [],
  })
}
