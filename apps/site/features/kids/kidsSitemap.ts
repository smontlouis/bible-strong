import { absoluteSiteUrl } from '../resources/publicSite'
import type { SitemapUrl } from '../resources/sitemap'
import { kidsSlug } from './kidsAddresses'
import { listKidsPages } from './kids.functions'
import { KIDS_INDEXED_LANGUAGES, type KidsLanguage } from './kidsLanguages'
import { buildKidsListPath, buildKidsPath, buildKidsStoryPath, KIDS_AGES } from './kidsRoutes'

/** One address per indexed language, each listing the others as alternates. */
const everyLanguage = (pathFor: (language: KidsLanguage) => string): SitemapUrl[] => {
  const alternates = KIDS_INDEXED_LANGUAGES.map(language => ({
    hrefLang: language,
    href: absoluteSiteUrl(pathFor(language)),
  }))
  return alternates.map(({ href }) => ({ loc: href, alternates }))
}

/**
 * The children's stories, their series, their ages and the people met in several of them, in
 * the languages offered to search engines (ADR-0134).
 */
export const listKidsSitemapUrls = async (): Promise<SitemapUrl[]> => [
  ...everyLanguage(buildKidsPath),
  ...KIDS_AGES.flatMap(age => everyLanguage(language => buildKidsListPath(language, 'ages', age))),
  ...(await listKidsPages()).flatMap(({ kind, key }) =>
    everyLanguage(language => {
      const slug = kidsSlug(language, kind, key)
      return kind === 'stories'
        ? buildKidsStoryPath(language, slug)
        : buildKidsListPath(language, kind, slug)
    })
  ),
]

export const KIDS_SITEMAPS = { 'kids.xml': listKidsSitemapUrls }
