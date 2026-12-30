import type { ContentLanguage } from '../resources/contentLanguages'
import addresses from './confessionsAddresses.json'

/**
 * The last word of every address of the section, by language and by what it names. The file is
 * written once from the titles (`scripts/confessions-addresses.mjs`) and only grows: a title
 * corrected later never moves its page. It is only read by the server.
 */
export type ConfessionsAddressKind = 'doctrines' | 'traditions'

type Addresses = Record<ContentLanguage, Record<ConfessionsAddressKind, Record<string, string>>>

const slugs = addresses as Addresses

/** Something published after the file was written is found under its own identity. */
export const confessionsSlug = (
  language: ContentLanguage,
  kind: ConfessionsAddressKind,
  id: string
): string => slugs[language][kind][id] ?? id

/** What an address names; its own word when the file does not know it. */
export const confessionsIdOf = (
  language: ContentLanguage,
  kind: ConfessionsAddressKind,
  slug: string
): string => Object.entries(slugs[language][kind]).find(([, word]) => word === slug)?.[0] ?? slug
