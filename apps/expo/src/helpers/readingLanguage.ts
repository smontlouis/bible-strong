import type { Book } from '~assets/bible_versions/books-desc'
import { versions } from '~helpers/bibleVersions'
import i18n, { getLanguage } from '~i18n'
import { isActiveLanguage, type ActiveLanguage } from '~helpers/languageUtils'

export type ReadingLanguage = ActiveLanguage

/**
 * The language of a reading's frame: the book's name, "Chapter", "Psalm". A version in an interface
 * language (French, English, Spanish…) brings its own; any other one (Hebrew, Greek, Latin) keeps the app's, so that the
 * frame of a text one studies stays readable.
 */
export const getReadingLanguage = (versionId?: string): ReadingLanguage => {
  const language = versionId ? versions[versionId]?.language : undefined
  if (language && isActiveLanguage(language)) return language
  return getLanguage()
}

/** A frame label (an i18n key) in the reading's language. */
export const translateForReading = (key: string, versionId?: string) =>
  i18n.t(key, { lng: getReadingLanguage(versionId) })

/** The book's name in the reading's language. */
export const getReadingBookName = (book: Pick<Book, 'Nom'>, versionId?: string) =>
  translateForReading(book.Nom, versionId)

/**
 * The language of a version's own text, as a `lang` tag: the reader marks each verse with it, so a
 * screen reader pronounces the KJV in English in a French app. None for a version mixing two
 * languages (the Hebrew and Greek interlinear), which keeps the page's.
 */
export const getVersionTextLanguage = (versionId: string): string | undefined => {
  const language = versions[versionId]?.language
  return language && language !== 'he-grc' ? language : undefined
}
