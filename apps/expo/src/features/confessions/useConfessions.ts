import { atom } from 'jotai/vanilla'
import type { ActiveLanguage } from '~helpers/languageUtils'
import useLanguage from '~helpers/useLanguage'
import { loadBundledConfessions } from './content/bundledConfessions'
import type { ConfessionsContent } from './types'

/**
 * The one place that reads the section's content, one file per app language. While the content is
 * written and reviewed, these are files of the repository: development builds read all of them, the
 * published phone app the French one alone (`bundledConfessions.ts`), for the accounts that see the
 * section. Once it is settled, this module will read the copy the app keeps of a file on the media
 * host, as the daily readings do (ADR-0118), and the screens will not change.
 *
 * French is the source; the other languages are built from it by the content's export (identifiers,
 * weights and links never change), and a text not translated yet stays in French.
 */
const loadContent = (language: ActiveLanguage): ConfessionsContent | null => {
  // Around the requires, not an early return before them: Metro drops the files only from a block
  // it removes whole.
  if (__DEV__) {
    switch (language) {
      case 'fr':
        return require('./content/confessions.fr.json') as ConfessionsContent
      case 'en':
        return require('./content/confessions.en.json') as ConfessionsContent
      case 'es':
        return require('./content/confessions.es.json') as ConfessionsContent
      case 'pt':
        return require('./content/confessions.pt.json') as ConfessionsContent
      case 'de':
        return require('./content/confessions.de.json') as ConfessionsContent
      case 'it':
        return require('./content/confessions.it.json') as ConfessionsContent
      case 'nl':
        return require('./content/confessions.nl.json') as ConfessionsContent
    }
  }
  return loadBundledConfessions()
}

export const useConfessions = (): ConfessionsContent | null => loadContent(useLanguage())

/**
 * The tradition the reader looks from (« Voir depuis »): a filter of this visit, kept nowhere.
 */
export const confessionsViewpointAtom = atom<string | null>(null)
