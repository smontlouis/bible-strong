import type { BibleVersionLanguage, Version } from '~helpers/bibleVersions'
import { compareText } from '~helpers/compareText'

export type BibleVersionAvailability = 'all' | 'downloaded'

/** The section of the reader's favourite versions, above the languages. */
export const FAVORITE_VERSIONS_SECTION = 'favorites'
/** Hebrew, Greek and the Hebrew and Greek interlinear Bible share one section. */
export const ORIGINAL_LANGUAGES_SECTION = 'original'

export type VersionCatalogItem = Version & {
  displayName: string
  /** Set on the rows of « Mes versions ». */
  isFavoriteEntry?: boolean
}

export type VersionCatalogLabels = {
  favorites: string
  /** The name of a language section, from a language code or ORIGINAL_LANGUAGES_SECTION. */
  section: (key: string) => string
}

export type VersionCatalogSection = {
  key: string
  title: string
  data: VersionCatalogItem[]
  /** How many versions the section holds, folded or not. */
  versionCount: number
  /** A folded section shows its header alone. */
  collapsed: boolean
  /** False while searching: every match is shown. */
  collapsible: boolean
}

export const getVersionCatalogLocation = (sections: VersionCatalogSection[], versionId: string) => {
  for (const [sectionIndex, section] of sections.entries()) {
    const itemIndex = section.data.findIndex(version => version.id === versionId)
    if (itemIndex >= 0) return { sectionIndex, itemIndex }
  }
  return null
}

export const filterVersionCatalogByAvailability = (
  catalog: Version[],
  availability: BibleVersionAvailability,
  downloadedVersionIds: ReadonlySet<string>
) =>
  availability === 'downloaded'
    ? catalog.filter(version => downloadedVersionIds.has(version.id))
    : catalog

export const getVersionLanguageSection = (language: BibleVersionLanguage | string) =>
  language === 'he' || language === 'grc' || language === 'he-grc'
    ? ORIGINAL_LANGUAGES_SECTION
    : language

/** Unfolded until the reader folds them: their favourites, the app's language and the originals. */
export const getDefaultExpandedVersionSections = (uiLanguage: string) => [
  FAVORITE_VERSIONS_SECTION,
  uiLanguage,
  ORIGINAL_LANGUAGES_SECTION,
]

/** Before the reader picks any: their default Bible, then the Bibles on the device. */
export const getSeededFavoriteVersionIds = (
  defaultVersionId: string | undefined,
  downloadedVersionIds: Iterable<string>
) => [...new Set([...(defaultVersionId ? [defaultVersionId] : []), ...downloadedVersionIds])]

type GetVersionCatalogSectionsOptions = {
  catalog: Version[]
  query: string
  uiLanguage: 'fr' | 'en'
  labels: VersionCatalogLabels
  favoriteVersionIds?: readonly string[]
  /** Defaults to getDefaultExpandedVersionSections. */
  expandedSections?: readonly string[]
}

// The families the alphabet would scatter: Segond, Darby, Français courant, King James.
const VERSIONS_LEADING_THEIR_LANGUAGE = [
  'LSG',
  'S21',
  'NBS',
  'NVS78P',
  'NEG79',
  'DBY',
  'DBR',
  'BFC',
  'FRC97',
  'NFC',
  'KJV',
  'NKJV',
  // The classic of each newer language: its reference Protestant translation
  'LUTH1912',
  'RV1909',
  'RIV1927',
  'SV1917',
  'BLIVRE',
  // The originals: the Hebrew and Greek Bible first, then the Hebrew text
  'BHG',
  'BHS',
]

const getLeadingRank = (versionId: string) => {
  const rank = VERSIONS_LEADING_THEIR_LANGUAGE.indexOf(versionId)
  return rank < 0 ? VERSIONS_LEADING_THEIR_LANGUAGE.length : rank
}

const normalizeSearchText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()

export const getVersionDisplayName = (version: Version, uiLanguage: 'fr' | 'en') =>
  uiLanguage === 'en' ? version.name_en || version.name : version.name

/** The versions with their display name, in the alphabet of the app's language. */
export const toCatalogItems = (catalog: Version[], uiLanguage: 'fr' | 'en'): VersionCatalogItem[] =>
  catalog
    .map(version => ({
      ...version,
      displayName: getVersionDisplayName(version, uiLanguage),
    }))
    .sort((left, right) => {
      const byName = compareText(left.displayName, right.displayName, uiLanguage, {
        sensitivity: 'base',
      })
      return byName || compareText(left.id, right.id, 'en', { sensitivity: 'base' })
    })

const matchesQuery = (version: Version, normalizedQuery: string) =>
  normalizeSearchText(
    [version.id, version.name, version.name_en, ...(version.searchKeywords ?? [])]
      .filter(Boolean)
      .join(' ')
  ).includes(normalizedQuery)

// A language is found by its name in the app's language, its own code, or the words of its section
const matchesSectionName = (key: string, title: string, normalizedQuery: string) =>
  normalizedQuery.length >= 2 &&
  normalizeSearchText(`${key} ${title}`)
    .split(/[^a-z0-9-]+/)
    .some(word => word.length > 0 && word.startsWith(normalizedQuery))

export const getVersionCatalogSections = ({
  catalog,
  query,
  uiLanguage,
  labels,
  favoriteVersionIds = [],
  expandedSections = getDefaultExpandedVersionSections(uiLanguage),
}: GetVersionCatalogSectionsOptions): VersionCatalogSection[] => {
  const items = toCatalogItems(catalog, uiLanguage)
  const normalizedQuery = normalizeSearchText(query.trim())
  const isSearching = normalizedQuery.length > 0

  const itemsBySection = new Map<string, VersionCatalogItem[]>()
  for (const item of items) {
    const key = getVersionLanguageSection(item.language)
    itemsBySection.set(key, [...(itemsBySection.get(key) ?? []), item])
  }
  // The app's language, the originals, then the other languages by name
  const sectionKeys = [...itemsBySection.keys()].sort((left, right) => {
    const rank = (key: string) =>
      key === uiLanguage ? 0 : key === ORIGINAL_LANGUAGES_SECTION ? 1 : 2
    return (
      rank(left) - rank(right) ||
      compareText(labels.section(left), labels.section(right), uiLanguage, { sensitivity: 'base' })
    )
  })

  const languageSections = sectionKeys.flatMap((key): VersionCatalogSection[] => {
    const title = labels.section(key)
    const sectionItems = (itemsBySection.get(key) ?? []).sort(
      (left, right) => getLeadingRank(left.id) - getLeadingRank(right.id)
    )
    const data = isSearching
      ? matchesSectionName(key, title, normalizedQuery)
        ? sectionItems
        : sectionItems.filter(version => matchesQuery(version, normalizedQuery))
      : sectionItems
    if (!data.length) return []

    const collapsed = !isSearching && !expandedSections.includes(key)
    return [
      {
        key,
        title,
        data: collapsed ? [] : data,
        versionCount: data.length,
        collapsed,
        collapsible: !isSearching,
      },
    ]
  })

  if (isSearching) return languageSections

  const itemsById = new Map(items.map(item => [item.id, item]))
  const favorites = favoriteVersionIds.flatMap(id => {
    const item = itemsById.get(id)
    return item ? [{ ...item, isFavoriteEntry: true }] : []
  })
  if (!favorites.length) return languageSections

  const favoritesCollapsed = !expandedSections.includes(FAVORITE_VERSIONS_SECTION)
  return [
    {
      key: FAVORITE_VERSIONS_SECTION,
      title: labels.favorites,
      data: favoritesCollapsed ? [] : favorites,
      versionCount: favorites.length,
      collapsed: favoritesCollapsed,
      collapsible: true,
    },
    ...languageSections,
  ]
}

/** Folds or unfolds one section; the result is what the reader's setting stores. */
export const toggleVersionSection = (expandedSections: readonly string[], key: string) =>
  expandedSections.includes(key)
    ? expandedSections.filter(section => section !== key)
    : [...expandedSections, key]

/** Adds a version to « Mes versions », or takes it out. */
export const toggleFavoriteVersion = (favoriteVersionIds: readonly string[], versionId: string) =>
  favoriteVersionIds.includes(versionId)
    ? favoriteVersionIds.filter(id => id !== versionId)
    : [...favoriteVersionIds, versionId]
