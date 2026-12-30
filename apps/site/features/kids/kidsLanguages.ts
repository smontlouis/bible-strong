import {
  CONTENT_LANGUAGES,
  isContentLanguage,
  type ContentLanguage,
} from '../resources/contentLanguages'

/** The languages the children's stories are published in (ADR-0133). */
export const KIDS_LANGUAGES = CONTENT_LANGUAGES
export type KidsLanguage = ContentLanguage
export const isKidsLanguage = isContentLanguage

/**
 * The languages offered to search engines: their pages are indexed, listed in the sitemaps and
 * named as alternates of one another. The other translations were made by machine and nobody
 * who speaks the language has read them: their pages exist, marked `noindex`. A language joins
 * this list once it has been read. This is the only switch (ADR-0134).
 */
export const KIDS_INDEXED_LANGUAGES: readonly KidsLanguage[] = ['fr', 'en']

export const isKidsLanguageIndexed = (language: KidsLanguage): boolean =>
  KIDS_INDEXED_LANGUAGES.includes(language)
