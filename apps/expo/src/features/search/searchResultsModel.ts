import type { SearchResult } from '~helpers/biblesDb'
import type { StrongLexiconSearchResult } from '~features/resources/strongLexiconAccess'
import type { SearchItemType, SearchItemFilters } from '~state/searchFilters'
import type { SearchResultSection } from './shared/SearchSectionBlock'
import {
  getDictionarySearchItems,
  getNaveSearchItems,
  getPassageSearchItems,
  getReferenceSearchItems,
  getStrongSearchItems,
  type DictionarySearchRow,
  type NaveSearchItemRow,
} from './shared/searchItems'
import type { SearchEntityResult } from './shared/searchResultTypes'
import {
  entityScopes,
  isCatalogScope,
  trailingCatalogScopes,
  type CatalogScope,
} from './discovery/catalogScopes'
import { searchItemFilterConfig } from './shared/searchItemFilterConfig'

export const SEARCH_MIN_QUERY_LENGTH = 2

export type SearchSectionId =
  | CatalogScope
  | 'reference'
  | 'notes'
  | 'links'
  | 'studies'
  | 'strong'
  | 'dictionary'
  | 'nave'
  | 'passages'
  | 'meaning'

export type SQLiteSearchResultSection = SearchResultSection<SearchSectionId> & {
  itemFilterType: SearchItemType
}

export type SearchFacetId = 'all' | SearchItemType

export type SearchFacet = {
  id: SearchFacetId
  count: number
}

const searchFacetOrder: SearchItemType[] = [
  'passages',
  'meaning',
  ...entityScopes,
  'notes',
  'links',
  'studies',
  'strong',
  'dictionary',
  'nave',
  ...trailingCatalogScopes,
]

type SearchLoadingState = {
  /** The catalogs being read. */
  catalog?: readonly CatalogScope[]
  meaning?: boolean
  passages: boolean
  notes: boolean
  links: boolean
  studies: boolean
  strong: boolean
  dictionary: boolean
  nave: boolean
}

type SearchResultsModelInput = {
  catalogResults?: SearchEntityResult[]
  /** The Book introductions the query names (ADR-0121), listed before the Bible references. */
  bookIntroductionResults?: SearchEntityResult[]
  /** The catalogs that could not be read. */
  catalogErrors?: readonly CatalogScope[]
  query: string
  debouncedQuery: string
  browseItemType?: SearchItemType
  itemFilters: SearchItemFilters
  noteResults: SearchEntityResult[]
  linkResults: SearchEntityResult[]
  studyResults: SearchEntityResult[]
  strongResults: StrongLexiconSearchResult[]
  dictionaryResults: DictionarySearchRow[]
  naveResults: NaveSearchItemRow[]
  passageResults: SearchResult[] | null
  totalPassageCount: number
  /** Passages of the topics the query names or comes close to, without the verses above. */
  meaningResults?: SearchResult[]
  totalMeaningCount?: number
  semanticSearchError?: string | null
  searchError: string | null
  loading: SearchLoadingState
  t: (key: string) => string
}

const getSection = ({
  id,
  title,
  items,
  itemFilterType,
  count = items.length,
}: {
  id: SearchSectionId
  title: string
  items: SearchEntityResult[]
  itemFilterType: SearchItemType
  count?: number
}): SQLiteSearchResultSection => ({
  id,
  title,
  count,
  items,
  iconType: itemFilterType,
  itemFilterType,
})

export const shouldShowSearchResultsList = ({
  query,
  debouncedQuery,
  browseItemType,
}: {
  query: string
  debouncedQuery: string
  browseItemType?: SearchItemType
}) =>
  Boolean(browseItemType) ||
  (Boolean(debouncedQuery) &&
    query.trim().length >= SEARCH_MIN_QUERY_LENGTH &&
    debouncedQuery.trim().length >= SEARCH_MIN_QUERY_LENGTH)

export const getSearchFacets = (sections: SQLiteSearchResultSection[]): SearchFacet[] => {
  const counts = new Map<SearchItemType, number>()

  sections.forEach(section => {
    counts.set(section.itemFilterType, (counts.get(section.itemFilterType) || 0) + section.count)
  })

  const facets = searchFacetOrder.flatMap(id => {
    const count = counts.get(id)
    return count === undefined ? [] : [{ id, count }]
  })
  const totalCount = facets.reduce((total, facet) => total + facet.count, 0)

  return [{ id: 'all', count: totalCount }, ...facets]
}

export const getSectionsForFacet = (sections: SQLiteSearchResultSection[], facet: SearchFacetId) =>
  facet === 'all' ? sections : sections.filter(section => section.itemFilterType === facet)

export const getSearchResultsModel = ({
  catalogResults = [],
  bookIntroductionResults = [],
  catalogErrors = [],
  query,
  debouncedQuery,
  browseItemType,
  itemFilters,
  noteResults,
  linkResults,
  studyResults,
  strongResults,
  dictionaryResults,
  naveResults,
  passageResults,
  totalPassageCount,
  meaningResults = [],
  totalMeaningCount = 0,
  semanticSearchError,
  searchError,
  loading,
  t,
}: SearchResultsModelInput) => {
  const meaningEnabled = itemFilters.meaning ?? itemFilters.passages
  const referenceItems = itemFilters.passages
    ? [...bookIntroductionResults, ...getReferenceSearchItems(debouncedQuery)]
    : []
  const noteItems = itemFilters.notes ? noteResults : []
  const linkItems = itemFilters.links ? linkResults : []
  const studyItems = itemFilters.studies ? studyResults : []
  const strongItems = itemFilters.strong ? getStrongSearchItems(strongResults, t) : []
  const dictionaryItems = itemFilters.dictionary ? getDictionarySearchItems(dictionaryResults) : []
  const naveItems = itemFilters.nave ? getNaveSearchItems(naveResults) : []
  const passageItems = itemFilters.passages ? getPassageSearchItems(passageResults ?? []) : []
  const meaningItems = meaningEnabled
    ? getPassageSearchItems(meaningResults, { idPrefix: 'meaning' })
    : []

  const getCatalogSections = (types: readonly CatalogScope[]) =>
    types.flatMap(type => {
      const items = catalogResults.filter(item => item.type === type)
      return itemFilters[type] &&
        (items.length || loading.catalog?.includes(type) || catalogErrors.includes(type))
        ? [
            getSection({
              id: type,
              title: t(searchItemFilterConfig[type].labelKey),
              items,
              itemFilterType: type,
            }),
          ]
        : []
    })
  // « Josué » asks for the man before the verses that name him: a whole name leads the results.
  const namedEntityScopes = entityScopes.filter(type =>
    catalogResults.some(item => item.type === type && item.catalogResult?.match === 'exact')
  )

  const sections: SQLiteSearchResultSection[] = [
    ...(referenceItems.length
      ? [
          getSection({
            id: 'reference',
            title: t('Référence biblique'),
            items: referenceItems,
            itemFilterType: 'passages',
          }),
        ]
      : []),
    ...getCatalogSections(namedEntityScopes),
    ...(passageItems.length || (itemFilters.passages && (loading.passages || searchError))
      ? [
          getSection({
            id: 'passages',
            title: t('Passages'),
            count: Math.max(totalPassageCount, passageItems.length),
            items: passageItems,
            itemFilterType: 'passages',
          }),
        ]
      : []),
    ...(meaningItems.length || (meaningEnabled && (loading.meaning || semanticSearchError))
      ? [
          getSection({
            id: 'meaning',
            title: t('Par le sens'),
            count: Math.max(totalMeaningCount, meaningItems.length),
            items: meaningItems,
            itemFilterType: 'meaning',
          }),
        ]
      : []),
    ...getCatalogSections(entityScopes.filter(type => !namedEntityScopes.includes(type))),
    ...(noteItems.length
      ? [getSection({ id: 'notes', title: t('Notes'), items: noteItems, itemFilterType: 'notes' })]
      : []),
    ...(linkItems.length
      ? [getSection({ id: 'links', title: t('Liens'), items: linkItems, itemFilterType: 'links' })]
      : []),
    ...(studyItems.length
      ? [
          getSection({
            id: 'studies',
            title: t('Études'),
            items: studyItems,
            itemFilterType: 'studies',
          }),
        ]
      : []),
    ...(strongItems.length
      ? [
          getSection({
            id: 'strong',
            title: t('Strong'),
            items: strongItems,
            itemFilterType: 'strong',
          }),
        ]
      : []),
    ...(dictionaryItems.length
      ? [
          getSection({
            id: 'dictionary',
            title: t('Dictionnaire'),
            items: dictionaryItems,
            itemFilterType: 'dictionary',
          }),
        ]
      : []),
    ...(naveItems.length
      ? [getSection({ id: 'nave', title: t('Nave'), items: naveItems, itemFilterType: 'nave' })]
      : []),
    // Commentaries, plans, the timeline and the videos come last, as in the facets: the Bible and its
    // studies are what a search is for first.
    ...getCatalogSections(trailingCatalogScopes),
  ]

  const isBrowseLoading =
    (isCatalogScope(browseItemType) && Boolean(loading.catalog?.includes(browseItemType))) ||
    (browseItemType === 'notes' && loading.notes) ||
    (browseItemType === 'links' && loading.links) ||
    (browseItemType === 'studies' && loading.studies) ||
    (browseItemType === 'strong' && loading.strong) ||
    (browseItemType === 'dictionary' && loading.dictionary) ||
    (browseItemType === 'nave' && loading.nave)
  const isWaitingForDebounce =
    !browseItemType &&
    query.trim().length >= SEARCH_MIN_QUERY_LENGTH &&
    query.trim() !== debouncedQuery.trim()
  const isLoading = browseItemType
    ? isBrowseLoading
    : isWaitingForDebounce ||
      Object.values(loading).some(value => (Array.isArray(value) ? value.length > 0 : value))

  const hasSearchQuery = Boolean(debouncedQuery)
  const showResultsList = shouldShowSearchResultsList({ query, debouncedQuery, browseItemType })
  const showNoResults = showResultsList && !isLoading && sections.length === 0 && !searchError

  return {
    hasSearchQuery,
    showResultsList,
    shouldRenderSearchList: showResultsList || !hasSearchQuery,
    isBrowseLoading,
    isLoading,
    showNoResults,
    sections,
  }
}
