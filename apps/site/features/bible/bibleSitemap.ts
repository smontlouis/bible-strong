import { absoluteSiteUrl, RESOURCE_LANGUAGES } from '../resources/publicSite'
import type { SitemapUrl } from '../resources/sitemap'
import { listBibleChapters } from './bible.functions'
import { bibleIntroductionAlternates } from './bibleIntroductionHead'
import {
  buildBibleIntroductionPath,
  buildBiblePath,
  hasBibleIntroduction,
  type BiblePresentation,
} from './bibleRoutes'

/** A book's introduction, with the same one in the other language where both name each other. */
const introductionUrl = (versionId: string, book: number): SitemapUrl => {
  const alternates = bibleIntroductionAlternates(versionId, book)
  return {
    loc: absoluteSiteUrl(buildBibleIntroductionPath({ versionId, book })),
    ...(alternates
      ? {
          alternates: Object.entries(alternates).map(([hrefLang, path]) => ({
            hrefLang,
            href: absoluteSiteUrl(path),
          })),
        }
      : {}),
  }
}

/**
 * One page per chapter of a version in one reading mode. The interlinear reading lists its
 * French and English glosses. Read as text in a reference Bible (LSG, KJV), each book opens on
 * its introduction (ADR-0121), the canonical one of its language. The verse pages of the well-known Bibles have sitemaps of
 * their own (`bibleVerseSitemap.ts`); the others are reached from their chapter.
 */
export const listBibleSitemapUrls = async (
  versionId: string,
  presentation: BiblePresentation
): Promise<SitemapUrl[]> =>
  (await listBibleChapters(versionId)).flatMap(({ book, chapter }, index, chapters) => {
    const location = { versionId, presentation, book, chapter }
    const opensBook = index === 0 || chapters[index - 1]?.book !== book
    const introduction =
      presentation === 'text' &&
      opensBook &&
      hasBibleIntroduction(book) &&
      // Only the reference Bibles' introductions are canonical; the others name them.
      bibleIntroductionAlternates(versionId, book)
        ? [introductionUrl(versionId, book)]
        : []
    if (presentation !== 'interlinear') {
      return [...introduction, { loc: absoluteSiteUrl(buildBiblePath(location)) }]
    }
    const alternates = RESOURCE_LANGUAGES.map(gloss => ({
      hrefLang: gloss,
      href: absoluteSiteUrl(buildBiblePath({ ...location, gloss })),
    }))
    return alternates.map(alternate => ({ loc: alternate.href, alternates }))
  })
