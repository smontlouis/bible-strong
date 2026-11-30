import { absoluteSiteUrl, type ResourceLanguage } from '../resources/publicSite'
import { buildResourceHead, type Breadcrumb } from '../resources/resourceHead'
import type { BibleIntroductionPageData } from './bibleIntroduction'
import { BIBLE_INTRODUCTION_MESSAGES } from './bibleIntroductionMessages'
import { bibleVersionBreadcrumbs } from './bibleBreadcrumbs'
import { buildBibleIntroductionPath } from './bibleRoutes'
import { defaultBibleVersionId } from './bibleVersions'

/** Bible › version › the introduction of the book. */
export const bibleIntroductionBreadcrumbs = (
  page: Pick<BibleIntroductionPageData, 'versionId' | 'language' | 'gloss' | 'book' | 'bookName'>
): Breadcrumb[] => [
  ...bibleVersionBreadcrumbs(page.versionId, page.language),
  {
    label: `${page.bookName} – ${BIBLE_INTRODUCTION_MESSAGES[page.language].breadcrumb}`,
    path: buildBibleIntroductionPath(page),
  },
]

/**
 * The same introduction in each language, for the reference Bible of each one (LSG, KJV): only
 * there does each page name the other in return.
 */
export const bibleIntroductionAlternates = (
  versionId: string,
  book: number
): Partial<Record<ResourceLanguage, string>> | undefined => {
  const references = { fr: defaultBibleVersionId('fr'), en: defaultBibleVersionId('en') }
  if (versionId !== references.fr && versionId !== references.en) return undefined
  return {
    fr: buildBibleIntroductionPath({ versionId: references.fr, book }),
    en: buildBibleIntroductionPath({ versionId: references.en, book }),
  }
}

/**
 * The page search engines index for an introduction: the one of the reference Bible of its
 * language (LSG, KJV). The text is the same in every Bible of a language, only the quote and the
 * links change, so each version keeps its page for its reader and names that one as canonical.
 */
export const bibleIntroductionCanonicalPath = (
  page: Pick<BibleIntroductionPageData, 'language' | 'book'>
) =>
  buildBibleIntroductionPath({ versionId: defaultBibleVersionId(page.language), book: page.book })

/** Title, description, canonical, language alternates and structured data of an introduction. */
export const buildBibleIntroductionHead = (page: BibleIntroductionPageData) => {
  const messages = BIBLE_INTRODUCTION_MESSAGES[page.language]
  const path = bibleIntroductionCanonicalPath(page)
  const breadcrumbs = bibleIntroductionBreadcrumbs(page)
  return buildResourceHead({
    title: messages.headTitle.replace('{book}', page.bookName).replace('{version}', page.versionId),
    description: page.description,
    path,
    language: page.language,
    alternates: bibleIntroductionAlternates(page.versionId, page.book),
    breadcrumbs,
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: `${messages.kicker} – ${page.bookName}`,
        description: page.description,
        inLanguage: page.language,
        url: absoluteSiteUrl(path),
        ...(page.hero ? { image: page.hero.picture.src } : {}),
        about: { '@type': 'Book', name: page.bookName },
        publisher: { '@type': 'Organization', name: 'Bible Strong' },
      },
    ],
    shareCard: {
      kind: 'title',
      kicker: messages.kicker,
      chip: page.versionId,
      title: page.bookName,
      facts: [page.genre?.name, page.chaptersLabel].filter(Boolean).join(' · '),
    },
  })
}
