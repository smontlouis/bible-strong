import type { ContentLanguage } from '../resources/contentLanguages'
import { absoluteSiteUrl } from '../resources/publicSite'
import type { SitemapUrl } from '../resources/sitemap'
import { listConfessionsPages } from './confessions.functions'
import { confessionsSlug } from './confessionsAddresses'
import {
  buildComparePath,
  buildConfessionsPath,
  buildDoctrinePath,
  buildTraditionPath,
  CONFESSIONS_INDEXED_LANGUAGES,
} from './confessionsRoutes'

/** One address per indexed language, each listing the others as alternates. */
const everyLanguage = (pathFor: (language: ContentLanguage) => string): SitemapUrl[] => {
  const alternates = CONFESSIONS_INDEXED_LANGUAGES.map(language => ({
    hrefLang: language,
    href: absoluteSiteUrl(pathFor(language)),
  }))
  return alternates.map(({ href }) => ({ loc: href, alternates }))
}

/** The doctrines, the traditions and the comparison, in the languages offered to search engines. */
export const listConfessionsSitemapUrls = async (): Promise<SitemapUrl[]> => [
  ...everyLanguage(buildConfessionsPath),
  ...everyLanguage(language => buildComparePath(language)),
  ...(await listConfessionsPages()).flatMap(({ kind, id }) =>
    everyLanguage(language => {
      const slug = confessionsSlug(language, kind, id)
      return kind === 'doctrines'
        ? buildDoctrinePath(language, slug)
        : buildTraditionPath(language, slug)
    })
  ),
]

export const CONFESSIONS_SITEMAPS = { 'traditions.xml': listConfessionsSitemapUrls }
