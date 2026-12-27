import type { Version } from './bibleVersions'

/** The licences of the texts that ask for more than their copyright line. */
const VERSION_LICENCES = {
  'public-domain': { labelKey: 'versionRights.publicDomain' },
  cc0: {
    labelKey: 'versionRights.publicDomainCc0',
    url: 'https://creativecommons.org/publicdomain/zero/1.0/',
  },
  'cc-by-3.0-br': { label: 'CC BY 3.0 BR', url: 'https://creativecommons.org/licenses/by/3.0/br/' },
  'cc-by-4.0': { label: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  'cc-by-sa-4.0': { label: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  'cc-by-nc-nd-4.0': {
    label: 'CC BY-NC-ND 4.0',
    url: 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
  },
  gfdl: { label: 'GNU FDL 1.3', url: 'https://www.gnu.org/licenses/fdl-1.3.html' },
} as const satisfies Record<string, { label?: string; labelKey?: string; url?: string }>

export type VersionRights = {
  licence?: keyof typeof VERSION_LICENCES
  /** What the publisher asks to print, in its own words. */
  notice?: string
  /** The publisher's own page, when the text was read elsewhere (`sourceUrl`). */
  publisherUrl?: string
  /** What Bible Strong changed: these licences ask to say so. */
  changes?: 'redWords' | 'reformatted'
  /** The publisher still revises the translation. */
  draft?: boolean
}

type Translate = (key: string) => string

export const getVersionLicence = (version: Pick<Version, 'rights'>, t: Translate) => {
  const licence = version.rights?.licence && VERSION_LICENCES[version.rights.licence]
  if (!licence) return null
  return {
    label: 'labelKey' in licence ? t(licence.labelKey) : licence.label,
    url: 'url' in licence ? licence.url : undefined,
  }
}

/**
 * The one line a list shows: who holds the rights and under which licence. The version's details
 * say the rest (« Droits et source »): the link to the licence, the changes, where it comes from.
 */
export const getVersionCreditLine = (version: Pick<Version, 'c' | 'rights'>, t: Translate) =>
  [
    version.c,
    getVersionLicence(version, t)?.label,
    version.rights?.draft && t('versionRights.draft'),
  ]
    .filter(Boolean)
    .join(' · ')

/** « ebible.org » from a page's address; a Google site keeps its own name. */
export const getSiteName = (url: string) =>
  url
    .replace(/^https?:\/\/(www\.)?/, '')
    .replace(/^sites\.google\.com\/site\//, '')
    .replace(/\/.*$/, '')
