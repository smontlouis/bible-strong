import { getMobileResourceCatalogEntry } from './mobileResourceCatalog'
import {
  ENGLISH_STRONG_BIBLE_PRIORITY,
  FRENCH_STRONG_BIBLE_PRIORITY,
  getStrongBibleCatalogIdentity,
  STRONG_BIBLE_FALLBACK_PRIORITY,
  type StrongBibleDatasetId,
  type StrongBibleVersionId,
} from './strongBibleCatalog'

export {
  ENGLISH_STRONG_BIBLE_PRIORITY,
  FRENCH_STRONG_BIBLE_PRIORITY,
  STRONG_BIBLE_FALLBACK_PRIORITY,
  type StrongBibleDatasetId,
  type StrongBibleVersionId,
} from './strongBibleCatalog'

export type StrongMode = 'visible' | 'hidden' | 'transliteration' | 'reverse-interlinear'

/**
 * Oldest publication schemas this reader understands. They are reader contracts, not
 * publication pins: newer schemas stay additive (ADR-0034). Which revision is published, its
 * archives and the text an index was built for are read from the catalog and from the files
 * themselves, never compiled into the application (ADR-0079).
 */
export const STRONG_BIBLE_INDEX_MIN_SCHEMA_VERSION = 4
export const REVERSE_INTERLINEAR_MIN_SCHEMA_VERSION = 2

export type StrongBiblePublicationArtifact = {
  url: string
  entry: string
  archiveSha256: string
  archiveBytes: number
  contentSha256: string
  contentBytes: number
}

export type StrongBibleIdentity = {
  applicationVersionId: StrongBibleVersionId
  datasetId: StrongBibleDatasetId
}

export type StrongBiblePublication = StrongBibleIdentity & {
  canonical: StrongBiblePublicationArtifact
  strong: StrongBiblePublicationArtifact
}

/** The Strong-capable Bibles and their datasets: identities, whatever revision is published. */
export const STRONG_BIBLE_PUBLICATIONS = Object.fromEntries(
  STRONG_BIBLE_FALLBACK_PRIORITY.map(versionId => [
    versionId,
    {
      applicationVersionId: versionId,
      datasetId: getStrongBibleCatalogIdentity(versionId).datasetId,
    },
  ])
) as Record<StrongBibleVersionId, StrongBibleIdentity>

const toArtifact = (resourceId: string): StrongBiblePublicationArtifact => {
  const entry = getMobileResourceCatalogEntry(resourceId)
  return {
    url: entry.url,
    entry: entry.entry,
    archiveSha256: entry.archiveSha256,
    archiveBytes: entry.archiveBytes,
    contentSha256: entry.contentSha256,
    contentBytes: entry.contentBytes,
  }
}

export const isStrongCapableBibleVersion = (versionId: string): versionId is StrongBibleVersionId =>
  versionId in STRONG_BIBLE_PUBLICATIONS

/** A Strong-capable Bible and its index as the catalog the application holds publishes them. */
export const getStrongBiblePublication = (
  versionId: StrongBibleVersionId
): StrongBiblePublication => ({
  ...STRONG_BIBLE_PUBLICATIONS[versionId],
  canonical: toArtifact(`bible:${versionId}`),
  strong: toArtifact(`bible-strong:${versionId}`),
})

/** Strong-capable Bibles are published as self-contained canonical Bibles (ADR-0066). */
export const usesCanonicalBibleExtras = (versionId: string): boolean =>
  isStrongCapableBibleVersion(versionId)

export const getStrongBibleAttributionKey = (
  versionId: StrongBibleVersionId
): 'versionSelector.strongAttribution' | 'versionSelector.strongAttributionEnglishSources' =>
  ENGLISH_STRONG_BIBLE_PRIORITY.includes(
    versionId as (typeof ENGLISH_STRONG_BIBLE_PRIORITY)[number]
  )
    ? 'versionSelector.strongAttributionEnglishSources'
    : 'versionSelector.strongAttribution'

const ENGLISH_BIBLE_VERSION_IDS = new Set([
  ...ENGLISH_STRONG_BIBLE_PRIORITY,
  'WEB',
  'NKJV',
  'ESV',
  'NIV',
  'EASY',
  'TLV',
  'NET',
  'GW',
  'CSB',
  'NLT',
  'GNT',
  'CEV',
  'DRA',
  'AMP',
  'YLT',
  'BBE',
  'GNV',
  'MSB',
  'WEBU',
  'WMB',
  'LSV',
  'ULB',
  'FBV',
  'T4T',
  'OJB',
])

/**
 * The Spanish, Portuguese, German, Italian and Dutch Bibles (eBible, #663). They have no Strong
 * edition: their readers, whose study resources are English, get the English Strong Bibles.
 * Listed here rather than read from bibleVersions, which this module must not import.
 */
export const OTHER_INTERFACE_LANGUAGE_BIBLE_VERSION_IDS = new Set([
  ...['RV1909', 'BES', 'SBLM', 'SBLL', 'RVG', 'V1602P', 'VBL', 'NBVES', 'PDPT'],
  ...['BLIVRE', 'BPM', 'NBVPT'],
  ...['LUTH1912', 'ELB1905', 'SCH1951', 'TKW1906', 'ELBBK'],
  ...['RIV1927', 'DIO1885', 'IFB'],
  ...['SV1917', 'OPW', 'OPV', 'NBG51'],
])

export const getStrongBibleFallbackPriority = (
  bibleVersionId: string
): readonly StrongBibleVersionId[] =>
  ENGLISH_BIBLE_VERSION_IDS.has(bibleVersionId) ||
  OTHER_INTERFACE_LANGUAGE_BIBLE_VERSION_IDS.has(bibleVersionId)
    ? ENGLISH_STRONG_BIBLE_PRIORITY
    : FRENCH_STRONG_BIBLE_PRIORITY

export const getStrongDatasetId = (versionId: string): StrongBibleDatasetId | undefined =>
  isStrongCapableBibleVersion(versionId)
    ? STRONG_BIBLE_PUBLICATIONS[versionId].datasetId
    : undefined

export const resolveStrongBibleVersion = (
  versionId: string,
  strongMode: StrongMode = 'hidden'
): { versionId: string; strongMode: StrongMode } => {
  return {
    versionId,
    strongMode: isStrongCapableBibleVersion(versionId) ? strongMode : 'hidden',
  }
}

export const resolveStrongNavigationVersionId = (
  versionId: string
): StrongBibleVersionId | undefined => {
  const resolvedVersionId = resolveStrongBibleVersion(versionId).versionId
  return isStrongCapableBibleVersion(resolvedVersionId) ? resolvedVersionId : undefined
}

/**
 * The Strong Bible that stands in for a reading Bible without a Strong index: the head of the
 * reading Bible's language (KJV for an English Bible, LSG otherwise).
 */
export const getLanguageDefaultStrongBibleVersionId = (
  readingBibleVersionId: string
): StrongBibleVersionId => getStrongBibleFallbackPriority(readingBibleVersionId)[0] ?? 'LSG'

/**
 * Whether a Strong Bible belongs to the reading Bible's language. A French Strong default kept
 * under an English reading Bible (or the reverse) was never picked for that reader (#608).
 */
export const isStrongBibleInReadingLanguage = (
  strongBibleVersionId: string,
  readingBibleVersionId: string
): boolean =>
  getStrongBibleFallbackPriority(readingBibleVersionId).includes(
    strongBibleVersionId as StrongBibleVersionId
  )

/**
 * The « Default Strong Bible » setting as the app reads it: the one the reader picked, otherwise
 * the one of their reading Bible's language. Never a fixed LSG, which showed French concordances
 * to English readers who opened the lexicon directly (#608).
 */
export const resolveDefaultStrongBibleVersionId = (
  storedVersionId: string | undefined,
  readingBibleVersionId: string
): StrongBibleVersionId =>
  (storedVersionId ? resolveStrongNavigationVersionId(storedVersionId) : undefined) ??
  getLanguageDefaultStrongBibleVersionId(readingBibleVersionId)
