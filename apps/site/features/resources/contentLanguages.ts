/**
 * The languages of what the site has in more than French and English: the children's stories
 * (ADR-0134) and « Une foi, des traditions » (ADR-0136). They are those of the application.
 */
export const CONTENT_LANGUAGES = ['fr', 'en', 'es', 'pt', 'de', 'it', 'nl'] as const
export type ContentLanguage = (typeof CONTENT_LANGUAGES)[number]

/** The same page in each language, for the menu and the head. */
export type LanguagePaths = Record<ContentLanguage, string>

export const isContentLanguage = (value: string | undefined): value is ContentLanguage =>
  (CONTENT_LANGUAGES as readonly string[]).includes(value ?? '')

export const pathsInEveryLanguage = (
  pathFor: (language: ContentLanguage) => string
): LanguagePaths =>
  Object.fromEntries(
    CONTENT_LANGUAGES.map(language => [language, pathFor(language)])
  ) as LanguagePaths

/** The first language of the browser the content exists in. */
export const preferredContentLanguage = (acceptLanguage: string | null): ContentLanguage =>
  (acceptLanguage ?? '')
    .split(',')
    .map(part => part.trim().slice(0, 2).toLowerCase())
    .find(isContentLanguage) ?? 'en'

/** Each language in its own words, for the menu that leads from one to another. */
export const CONTENT_LANGUAGE_NAMES: Record<ContentLanguage, string> = {
  fr: 'Français',
  en: 'English',
  es: 'Español',
  pt: 'Português',
  de: 'Deutsch',
  it: 'Italiano',
  nl: 'Nederlands',
}

/** The Bible a reference opens in, the one the application gives each language. */
export const CONTENT_BIBLE_VERSIONS: Record<ContentLanguage, string> = {
  fr: 'LSG',
  en: 'KJV',
  es: 'RV1909',
  pt: 'BLIVRE',
  de: 'LUTH1912',
  it: 'RIV1927',
  nl: 'SV1917',
}

export const CONTENT_OG_LOCALES: Record<ContentLanguage, string> = {
  fr: 'fr_FR',
  en: 'en_US',
  es: 'es_ES',
  pt: 'pt_BR',
  de: 'de_DE',
  it: 'it_IT',
  nl: 'nl_NL',
}

const CONTENT_PATH = /^\/(?:kids|traditions)\/([a-z]{2})(?:\/|$)/u

/** The language of a page of these sections, from its path; nothing elsewhere on the site. */
export const contentPathLanguage = (pathname: string): ContentLanguage | undefined => {
  const language = CONTENT_PATH.exec(pathname)?.[1]
  return isContentLanguage(language) ? language : undefined
}
