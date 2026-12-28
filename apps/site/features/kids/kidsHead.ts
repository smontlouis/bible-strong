import { CONTENT_OG_LOCALES } from '../resources/contentLanguages'
import { absoluteSiteUrl } from '../resources/publicSite'
import { truncateText } from '../resources/editorialHtml'
import { buildResourceHead, type Breadcrumb } from '../resources/resourceHead'
import { shareCardExcerpt } from '../share/shareCardText'
import type {
  KidsAgePageData,
  KidsHomePageData,
  KidsLanguagePaths,
  KidsPersonPageData,
  KidsSeriesPageData,
  KidsStoryCard,
  KidsStoryPageData,
} from './kids.functions'
import { isKidsPersonIndexed } from './kidsCatalog'
import {
  isKidsLanguageIndexed,
  KIDS_INDEXED_LANGUAGES,
  type KidsLanguage,
} from './kidsLanguages'
import { buildKidsPath, KIDS_NAME, kidsBreadcrumbs } from './kidsRoutes'
import { countKidsStories, fillKids, KIDS_MESSAGES } from './messages'

type ShareCard = NonNullable<Parameters<typeof buildResourceHead>[0]['shareCard']>

const DESCRIPTION_TITLES = 4
const DESCRIPTION_LENGTH = 155

const PUBLISHER = {
  '@type': 'Organization',
  name: 'Bible Strong',
  url: absoluteSiteUrl('/'),
  logo: absoluteSiteUrl('/images/icon-144.png'),
}

/** The titles a description names, a few of them. */
const someTitles = (stories: readonly KidsStoryCard[]): string =>
  stories
    .slice(0, DESCRIPTION_TITLES)
    .map(({ title }) => title)
    .join(', ')

/** What every page of the section shares: its languages, its fonts and whether it is indexed. */
const kidsHead = ({
  language,
  languagePaths,
  indexable = true,
  ...page
}: {
  language: KidsLanguage
  languagePaths: KidsLanguagePaths
  indexable?: boolean
  title: string
  description: string
  path: string
  breadcrumbs?: Breadcrumb[]
  structuredData: Record<string, unknown>[]
  ogType?: 'article' | 'website'
  shareCard: ShareCard
}) => {
  const indexed = indexable && isKidsLanguageIndexed(language)
  const head = buildResourceHead({
    ...page,
    description: truncateText(page.description, DESCRIPTION_LENGTH),
    language: language === 'fr' ? 'fr' : 'en',
    ogLocale: CONTENT_OG_LOCALES[language],
    // A page kept out of the search engines is nobody's alternate.
    alternates: indexed
      ? Object.fromEntries(KIDS_INDEXED_LANGUAGES.map(other => [other, languagePaths[other]]))
      : undefined,
    defaultLanguage: 'en',
    indexable: indexed,
  })
  return {
    ...head,
    links: [...KIDS_FONT_PRELOADS, ...head.links.filter(({ rel }) => rel !== 'preload')],
  }
}

const KIDS_FONT_PRELOADS = [
  '/fonts/kids/Grandstander-ExtraBold.woff2',
  '/fonts/kids/Andika-Regular.woff2',
].map(href => ({
  rel: 'preload',
  as: 'font',
  type: 'font/woff2',
  href,
  crossOrigin: 'anonymous' as const,
}))

const itemList = (stories: readonly KidsStoryCard[]) => ({
  '@type': 'ItemList',
  numberOfItems: stories.length,
  itemListElement: stories.map((story, at) => ({
    '@type': 'ListItem',
    position: at + 1,
    url: absoluteSiteUrl(story.path),
    name: story.title,
  })),
})

const childrenFrom = (age: number) => ({
  audience: { '@type': 'PeopleAudience', suggestedMinAge: age, audienceType: 'children' },
  typicalAgeRange: `${age}-`,
})

export const buildKidsHomeHead = (page: KidsHomePageData) => {
  const { language, storyCount } = page
  const messages = KIDS_MESSAGES[language]
  const path = buildKidsPath(language)
  const description = fillKids(messages.homeDescription, { count: storyCount })
  return kidsHead({
    ...page,
    title: messages.homeHeadTitle,
    description,
    path,
    ogType: 'website',
    shareCard: {
      kind: 'title',
      kicker: KIDS_NAME,
      title: messages.homeTitle,
      facts: countKidsStories(language, storyCount),
      pictures: page.sharePictures,
    },
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': absoluteSiteUrl(path),
        url: absoluteSiteUrl(path),
        name: messages.homeTitle,
        description,
        inLanguage: language,
        isAccessibleForFree: true,
        publisher: PUBLISHER,
        ...childrenFrom(page.ages[0]!.age),
        mainEntity: itemList(page.bestKnown),
      },
    ],
  })
}

export const buildKidsSeriesHead = (page: KidsSeriesPageData) => {
  const { language, title, path, stories } = page
  const messages = KIDS_MESSAGES[language]
  const count = countKidsStories(language, stories.length)
  const description = fillKids(messages.seriesDescription, {
    title,
    stories: count,
    titles: someTitles(stories),
  })
  return kidsHead({
    ...page,
    title: fillKids(messages.seriesHeadTitle, { title, stories: count }),
    description,
    breadcrumbs: kidsBreadcrumbs(language, { label: title }),
    ogType: 'website',
    shareCard: {
      kind: 'entity',
      kicker: KIDS_NAME,
      chip: count,
      title,
      excerpt: shareCardExcerpt(someTitles(stories), true),
      picture: page.sharePicture,
    },
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': absoluteSiteUrl(path),
        url: absoluteSiteUrl(path),
        name: title,
        description,
        inLanguage: language,
        isAccessibleForFree: true,
        publisher: PUBLISHER,
        mainEntity: itemList(stories),
      },
    ],
  })
}

export const buildKidsAgeHead = (page: KidsAgePageData) => {
  const { language, age, path, storyCount } = page
  const messages = KIDS_MESSAGES[language]
  const stories = page.series.flatMap(series => series.stories)
  const title = fillKids(messages.ageTitle, { age })
  const description = fillKids(messages.ageDescription, {
    count: storyCount,
    age,
    titles: someTitles(stories),
  })
  return kidsHead({
    ...page,
    title: fillKids(messages.ageHeadTitle, { age }),
    description,
    breadcrumbs: kidsBreadcrumbs(language, { label: title }),
    ogType: 'website',
    shareCard: {
      kind: 'title',
      kicker: KIDS_NAME,
      title,
      facts: countKidsStories(language, storyCount),
    },
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': absoluteSiteUrl(path),
        url: absoluteSiteUrl(path),
        name: title,
        description,
        inLanguage: language,
        isAccessibleForFree: true,
        publisher: PUBLISHER,
        ...childrenFrom(age),
        mainEntity: itemList(stories),
      },
    ],
  })
}

export const buildKidsStoryHead = (page: KidsStoryPageData) => {
  const { language, title, path, age, minutes } = page
  const messages = KIDS_MESSAGES[language]
  return kidsHead({
    ...page,
    title: fillKids(messages.storyHeadTitle, { title }),
    description: page.description,
    breadcrumbs: kidsBreadcrumbs(
      language,
      { label: page.series.title, path: page.series.path },
      { label: title }
    ),
    shareCard: {
      kind: 'entity',
      kicker: KIDS_NAME,
      chip: fillKids(messages.fromAge, { age }),
      title,
      facts: page.reference,
      picture: page.sharePicture,
    },
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        '@id': absoluteSiteUrl(path),
        url: absoluteSiteUrl(path),
        mainEntityOfPage: absoluteSiteUrl(path),
        headline: title,
        description: page.description,
        genre: messages.homeTitle,
        image: [page.sharePicture, ...page.pages.map(({ picture }) => picture)],
        inLanguage: language,
        isAccessibleForFree: true,
        author: PUBLISHER,
        publisher: PUBLISHER,
        timeRequired: `PT${minutes}M`,
        ...childrenFrom(age),
        isBasedOn: { '@type': 'CreativeWork', name: page.reference },
        about: page.people.map(({ name }) => ({ '@type': 'Person', name })),
        isPartOf: {
          '@type': 'CreativeWorkSeries',
          '@id': absoluteSiteUrl(page.series.path),
          name: page.series.title,
        },
        position: page.series.position,
      },
    ],
  })
}

export const buildKidsPersonHead = (page: KidsPersonPageData) => {
  const { language, name, path, stories } = page
  const messages = KIDS_MESSAGES[language]
  const description = [
    fillKids(messages.personDescription, {
      name,
      stories: countKidsStories(language, stories.length),
    }),
    page.paragraphs[0] ?? '',
  ]
    .join(' ')
    .trim()
  return kidsHead({
    ...page,
    // Two people of one name are told apart by what is said of them.
    title: fillKids(messages.personHeadTitle, {
      name: page.namesake ? `${name} (${page.subtitle})` : name,
    }),
    description,
    indexable: isKidsPersonIndexed(page),
    breadcrumbs: kidsBreadcrumbs(language, { label: name }),
    shareCard: {
      kind: 'entity',
      kicker: KIDS_NAME,
      chip: countKidsStories(language, stories.length),
      title: name,
      excerpt: shareCardExcerpt(page.subtitle, Boolean(page.sharePicture)),
      picture: page.sharePicture,
    },
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': absoluteSiteUrl(path),
        url: absoluteSiteUrl(path),
        name: fillKids(messages.personHeadTitle, { name }),
        description,
        inLanguage: language,
        isAccessibleForFree: true,
        publisher: PUBLISHER,
        about: { '@type': 'Person', name, description: page.subtitle, image: page.picture },
        mainEntity: itemList(stories),
      },
    ],
  })
}
