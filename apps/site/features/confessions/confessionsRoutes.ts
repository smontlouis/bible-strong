import { isContentLanguage, type ContentLanguage } from '../resources/contentLanguages'
import { WEB_APP_ORIGIN } from '../resources/publicSite'

/**
 * The languages offered to search engines: their pages are indexed, listed in the sitemaps and
 * named as alternates of one another. The other translations were made by machine and nobody who
 * speaks the language has read them: their pages exist, marked `noindex`. A language joins this
 * list once it has been read. This is the only switch (ADR-0136).
 */
export const CONFESSIONS_INDEXED_LANGUAGES: readonly ContentLanguage[] = ['fr', 'en']

export const isConfessionsLanguageIndexed = (language: ContentLanguage): boolean =>
  CONFESSIONS_INDEXED_LANGUAGES.includes(language)

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u

/**
 * Reads the language and the last word of an address of the section. Letter case is the only
 * other spelling tolerated: the result carries the lowercase form to redirect to.
 */
export const parseConfessionsRoute = (params: {
  language: string
  slug?: string
}): { language: ContentLanguage; slug?: string } | undefined => {
  const language = params.language.toLowerCase()
  if (!isContentLanguage(language)) return undefined
  if (params.slug === undefined) return { language }
  const slug = params.slug.toLowerCase()
  return SLUG_PATTERN.test(slug) ? { language, slug } : undefined
}

export const buildConfessionsPath = (language: ContentLanguage): string => `/traditions/${language}`

export const buildTraditionPath = (language: ContentLanguage, slug: string): string =>
  `${buildConfessionsPath(language)}/${slug}`

export const buildDoctrinePath = (language: ContentLanguage, slug: string): string =>
  `${buildConfessionsPath(language)}/doctrines/${slug}`

/** The eleven traditions, by the identity their files give them. */
const TRADITION_IDS = [
  'cat',
  'orth',
  'luth',
  'ref',
  'angl',
  'meth',
  'bapt',
  'pent',
  'adv',
  'tj',
  'lds',
] as const

/** Two traditions to compare, `?a=cat&b=orth`. */
export type ComparedTraditions = { a?: string; b?: string }

const readTradition = (value: unknown): string | undefined =>
  TRADITION_IDS.find(id => id === value)

/** Anything but a tradition is left out of the address. */
export const validateCompareSearch = (search: Record<string, unknown>): ComparedTraditions => {
  const a = readTradition(search.a)
  const b = readTradition(search.b)
  return { ...(a ? { a } : {}), ...(b ? { b } : {}) }
}

export const buildComparePath = (
  language: ContentLanguage,
  { a, b }: ComparedTraditions = {}
): string => {
  const search = [a && `a=${a}`, b && `b=${b}`].filter(Boolean).join('&')
  return `${buildConfessionsPath(language)}/compare${search && `?${search}`}`
}

/** The section in the study workspace, on the doctrine or the tradition of the page. */
export const buildWebAppConfessionsUrl = (page?: {
  kind: 'doctrine' | 'tradition'
  id: string
}): string =>
  `${WEB_APP_ORIGIN}/confessions${page ? `-${page.kind}?id=${encodeURIComponent(page.id)}` : ''}`
