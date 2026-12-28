import type { ActiveLanguage } from '~helpers/languageUtils'
import {
  CONFESSIONS_CATALOG_URL,
  getConfessionsUri,
  parseConfessions,
  readCatalogHash,
} from './confessionsFormat'
import { keepConfessions, readKeptConfessions } from './confessionsStore'
import type { ConfessionsContent } from './types'

const FETCH_TIMEOUT = 15_000

const fetchText = async (url: string) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT)
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) throw new Error(`CONFESSIONS_FETCH_${response.status}`)
    return await response.text()
  } finally {
    clearTimeout(timeout)
  }
}

/** The current file, unless it is the one already here. */
const fetchCurrent = async (language: ActiveLanguage, here?: string) => {
  const hash = readCatalogHash(await fetchText(CONFESSIONS_CATALOG_URL), language)
  if (!hash) throw new Error('CONFESSIONS_CATALOG')
  if (hash === here) return undefined
  const text = await fetchText(getConfessionsUri(language, hash))
  const content = parseConfessions(text)
  if (!content) throw new Error('CONFESSIONS_FORMAT')
  // A device out of room still reads what it has just fetched.
  await keepConfessions(language, { hash, text }).catch(() => undefined)
  return content
}

/**
 * The section's texts in one language: the copy of this device at once, a correction being fetched
 * behind it for the next launch; without a copy, the file of the media host, which is then kept.
 */
export const loadConfessions = async (language: ActiveLanguage): Promise<ConfessionsContent> => {
  const kept = await readKeptConfessions(language)
  const here = kept && parseConfessions(kept.text)
  if (here) {
    void fetchCurrent(language, kept.hash).catch(() => undefined)
    return here
  }
  const content = await fetchCurrent(language)
  if (!content) throw new Error('CONFESSIONS_UNAVAILABLE')
  return content
}

/**
 * The files of the repository, which development builds read so that a new export shows at once,
 * unless they are told to read a media folder.
 */
export const readRepositoryConfessions = (language: ActiveLanguage): ConfessionsContent | null => {
  // Around the requires, not an early return before them: Metro drops the files only from a block
  // it removes whole.
  if (__DEV__ && !process.env.EXPO_PUBLIC_CONFESSIONS_MEDIA_URL) {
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
  return null
}
