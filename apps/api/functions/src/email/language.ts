// The language of a reader's mails: the interface language the app writes in the account
// (`users/{uid}.language`, ADR-0125) or gives RevenueCat (its `language` attribute); before an app
// that does, the Bibles the reader opens tell it, then the store's country.

import type { MailLanguage } from './copy'

const ENGLISH_BIBLES = new Set(['KJV', 'KJVS', 'NKJV', 'ESV', 'NIV', 'BSB', 'WEB', 'ASV', 'YLT', 'NASB', 'NLT', 'GNT', 'CEV', 'DRA', 'BBE', 'GNV', 'MSB', 'WEBU', 'WMB', 'LSV', 'ULB', 'FBV', 'T4T', 'OJB'])

const ENGLISH_COUNTRIES = new Set([
  'US', 'GB', 'IE', 'AU', 'NZ', 'ZA', 'NG', 'GH', 'KE', 'UG', 'TZ', 'ZM', 'ZW', 'SG', 'PH', 'IN', 'JM', 'TT',
])

type UserDoc = { language?: unknown; bible?: { settings?: { defaultBibleVersion?: string }; history?: Record<string, { version?: string }> | { version?: string }[] } }

export const languageFromAttribute = (value: unknown): MailLanguage | null => {
  if (typeof value !== 'string') return null
  const code = value.toLowerCase().slice(0, 2)
  // Mails are written in French and English: any other interface language (es, pt, de…) reads
  // the English ones, like its study resources.
  return code === 'fr' ? 'fr' : /^[a-z]{2}$/.test(code) ? 'en' : null
}

/** French or English from the versions a reader reads, or null when they say nothing. */
export const languageFromBibles = (user: UserDoc | undefined): MailLanguage | null => {
  const counts = { fr: 0, en: 0 }
  const count = (version: string | undefined, weight: number) => {
    if (!version) return
    counts[ENGLISH_BIBLES.has(version) ? 'en' : 'fr'] += weight
  }
  count(user?.bible?.settings?.defaultBibleVersion, 5)
  for (const entry of Object.values(user?.bible?.history ?? {})) count(entry?.version, 1)
  if (counts.fr + counts.en === 0) return null
  return counts.en > counts.fr ? 'en' : 'fr'
}

export const languageFromCountry = (country: unknown): MailLanguage =>
  typeof country === 'string' && ENGLISH_COUNTRIES.has(country.toUpperCase()) ? 'en' : 'fr'

export const resolveLanguage = (attribute: unknown, user: UserDoc | undefined, country: unknown): MailLanguage =>
  languageFromAttribute(user?.language) ??
  languageFromAttribute(attribute) ??
  languageFromBibles(user) ??
  languageFromCountry(country)
