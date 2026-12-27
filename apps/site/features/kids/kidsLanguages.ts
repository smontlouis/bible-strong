/** The languages the children's stories are published in (ADR-0133). */
export const KIDS_LANGUAGES = ['fr', 'en', 'es', 'pt', 'de', 'it', 'nl'] as const
export type KidsLanguage = (typeof KIDS_LANGUAGES)[number]

export const isKidsLanguage = (value: string | undefined): value is KidsLanguage =>
  (KIDS_LANGUAGES as readonly string[]).includes(value ?? '')

/**
 * The languages offered to search engines: their pages are indexed, listed in the sitemaps and
 * named as alternates of one another. The other translations were made by machine and nobody
 * who speaks the language has read them: their pages exist, marked `noindex`. A language joins
 * this list once it has been read. This is the only switch (ADR-0134).
 */
export const KIDS_INDEXED_LANGUAGES: readonly KidsLanguage[] = ['fr', 'en']

export const isKidsLanguageIndexed = (language: KidsLanguage): boolean =>
  KIDS_INDEXED_LANGUAGES.includes(language)

/** Each language in its own words, for the menu that leads from one to another. */
export const KIDS_LANGUAGE_NAMES: Record<KidsLanguage, string> = {
  fr: 'Français',
  en: 'English',
  es: 'Español',
  pt: 'Português',
  de: 'Deutsch',
  it: 'Italiano',
  nl: 'Nederlands',
}

/** The Bible a story's reference opens in, the one the application gives each language. */
export const KIDS_BIBLE_VERSIONS: Record<KidsLanguage, string> = {
  fr: 'LSG',
  en: 'KJV',
  es: 'RV1909',
  pt: 'BLIVRE',
  de: 'LUTH1912',
  it: 'RIV1927',
  nl: 'SV1917',
}

export const KIDS_OG_LOCALES: Record<KidsLanguage, string> = {
  fr: 'fr_FR',
  en: 'en_US',
  es: 'es_ES',
  pt: 'pt_BR',
  de: 'de_DE',
  it: 'it_IT',
  nl: 'nl_NL',
}

const KIDS_PATH = /^\/kids\/([a-z]{2})(?:\/|$)/u

/** The language of a page of the section, from its path; nothing elsewhere on the site. */
export const kidsPathLanguage = (pathname: string): KidsLanguage | undefined => {
  const language = KIDS_PATH.exec(pathname)?.[1]
  return isKidsLanguage(language) ? language : undefined
}
