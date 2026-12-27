import addresses from './kidsAddresses.json'
import type { KidsLanguage } from './kidsLanguages'

/**
 * The last word of every address of the section, by language and by what it names. The file is
 * written once from the titles (`scripts/kids-addresses.mjs`) and only grows: a title corrected
 * later never moves its page. It is large, and only read by the server.
 */
export type KidsAddressKind = 'stories' | 'series' | 'people'

type Addresses = Record<KidsLanguage, Record<KidsAddressKind, Record<string, string>>>

const slugs = addresses as Addresses

/** Something published after the file was written is found under its own identity. */
export const kidsSlug = (language: KidsLanguage, kind: KidsAddressKind, key: string): string =>
  slugs[language][kind][key] ?? key

// Built when first asked, never as the module loads: that would keep the file in the pages' script.
const keysBySlug = new Map<string, Map<string, string>>()
const readKeys = (language: KidsLanguage, kind: KidsAddressKind): Map<string, string> => {
  const name = `${language}/${kind}`
  const known = keysBySlug.get(name)
  if (known) return known
  const keys = new Map(Object.entries(slugs[language][kind]).map(([key, slug]) => [slug, key]))
  keysBySlug.set(name, keys)
  return keys
}

/** What an address names; its own word when the file does not know it. */
export const kidsKeyOf = (language: KidsLanguage, kind: KidsAddressKind, slug: string): string =>
  readKeys(language, kind).get(slug) ?? slug
