import { WEB_APP_ORIGIN } from '../resources/publicSite'
import type { Breadcrumb } from '../resources/resourceHead'
import { isKidsLanguage, type KidsLanguage } from './kidsLanguages'

/** The ages the stories start at. */
export const KIDS_AGES = [4, 6, 8] as const
export type KidsAge = (typeof KIDS_AGES)[number]

/** Beside the stories, which stand right after the language. */
export type KidsListKind = 'series' | 'people' | 'ages'

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u

/**
 * Reads the language and the last word of an address of the section. Letter case is the only
 * other spelling tolerated: the result carries the lowercase form to redirect to.
 */
export const parseKidsRoute = (params: {
  language: string
  slug?: string
}): { language: KidsLanguage; slug?: string } | undefined => {
  const language = params.language.toLowerCase()
  if (!isKidsLanguage(language)) return undefined
  if (params.slug === undefined) return { language }
  const slug = params.slug.toLowerCase()
  return SLUG_PATTERN.test(slug) ? { language, slug } : undefined
}

export const readKidsAge = (slug: string): KidsAge | undefined =>
  KIDS_AGES.find(age => String(age) === slug)

export const buildKidsPath = (language: KidsLanguage): string => `/kids/${language}`

export const buildKidsStoryPath = (language: KidsLanguage, slug: string): string =>
  `${buildKidsPath(language)}/${slug}`

export const buildKidsListPath = (
  language: KidsLanguage,
  kind: KidsListKind,
  slug: string | number
): string => `${buildKidsPath(language)}/${kind}/${slug}`

/** The section in the study workspace, on the story when one is given. */
export const buildWebAppKidsUrl = (storyId?: string): string =>
  `${WEB_APP_ORIGIN}/kids${storyId ? `/read?id=${encodeURIComponent(storyId)}` : ''}`

export const KIDS_NAME = 'Bible Strong Kids'

/** The path leading to a page: the section, what it belongs to, then the page itself. */
export const kidsBreadcrumbs = (language: KidsLanguage, ...steps: Breadcrumb[]): Breadcrumb[] => [
  { label: KIDS_NAME, path: buildKidsPath(language) },
  ...steps,
]
