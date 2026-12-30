export { parseConfessions, readCatalogHash } from '@bible-strong/resource-domain/confessions'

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
