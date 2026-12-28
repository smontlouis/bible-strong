import type { ConfessionsContent } from './types'

/**
 * The files of « Une foi, des traditions » on the public media host (ADR-0130): one per language,
 * whose address holds the hash of its content, and one catalog that says which are current. They
 * are put there by `apps/resource-studio/workflows/confessions/`.
 * `EXPO_PUBLIC_CONFESSIONS_MEDIA_URL` names another folder, to try a build of theirs locally.
 */
const MEDIA_URL = (
  process.env.EXPO_PUBLIC_CONFESSIONS_MEDIA_URL || 'https://media.bible-strong.app/confessions'
).replace(/\/$/, '')

export const CONFESSIONS_CATALOG_URL = `${MEDIA_URL}/catalog.json`
export const getConfessionsUri = (language: string, hash: string) =>
  `${MEDIA_URL}/${language}/${hash}.json`

const HASH_PATTERN = /^[0-9a-f]{12}$/

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** The current file of a language, from the text of the catalog. */
export const readCatalogHash = (text: string, language: string): string | undefined => {
  const catalog = parseJson(text)
  if (
    !isRecord(catalog) ||
    catalog.format !== 'bible-strong-confessions-catalog' ||
    catalog.version !== 1 ||
    !isRecord(catalog.languages)
  )
    return undefined
  const entry = catalog.languages[language]
  return isRecord(entry) && typeof entry.hash === 'string' && HASH_PATTERN.test(entry.hash)
    ? entry.hash
    : undefined
}

/** Reads a content file, or nothing when it is not one this version of the app knows. */
export const parseConfessions = (text: string): ConfessionsContent | undefined => {
  const content = parseJson(text)
  return isRecord(content) &&
    content.version === 1 &&
    Array.isArray(content.groups) &&
    Array.isArray(content.traditions) &&
    Array.isArray(content.doctrines) &&
    isRecord(content.debates)
    ? (content as unknown as ConfessionsContent)
    : undefined
}
