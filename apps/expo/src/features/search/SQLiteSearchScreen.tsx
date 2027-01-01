import { getSimpleStrongModuleId } from '@bible-strong/resource-domain/strong-lexicon'
import { titleFontStyle } from '~themes/styleValues'
import { getPrimaryStrongLexiconAvailability } from '~features/resources/layeredStrongLexiconAccess'
import { usePassageFilterChoices } from './usePassageFilterChoices'
import { getSearchRateLimitNotice, searchRateLimitQueryOptions } from './searchRateLimit'
import { getTabForSearchResult } from '~features/app-switcher/commandPalette/searchResultTab'
import PassageActionButtons from './discovery/PassageActionButtons'
import { useCatalogSearch } from './discovery/useCatalogSearch'
import { catalogScopes, isCatalogScope } from './discovery/catalogScopes'
import { useSelectCatalogResult } from './discovery/useSelectCatalogResult'
import {
  findBookIntroductions,
  getBookIntroductionSearchItem,
} from '~features/bookIntroduction/bookIntroductionSearch'
import { useBookIntroductionsAvailable } from '~features/bookIntroduction/useBookIntroductionsAvailable'
import { normalizeSearchItemFilters } from '~state/searchFilters'
import generateUUID from '~helpers/generateUUID'
import { useOpenInNewTab } from '~features/app-switcher/utils/useOpenInNewTab'
import { usePassageSearch } from './usePassageSearch'
import { useTheme as useStylingTheme, useTheme } from '~themes/ThemeProvider'
import PageContent, { pageContentStyle } from '~common/ui/PageContent'
import type { ReactNode } from 'react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FlatList, Keyboard, StyleSheet } from 'react-native'
import { TextInput } from '~common/ui/InterfaceTextInput'
import { KeyboardAwareScrollView, useKeyboardState } from '~common/KeyboardAwareScrollView'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { useSearchFocusRequest } from '~features/search/searchFocusRequest'
import Empty from '~common/Empty'
import AlphabetList from '~common/AlphabetList'
import FilterHeaderButton from '~common/FilterHeaderButton'
import SearchQueryInput from './SearchQueryInput'
import SearchSpinner from './SearchSpinner'
import { usePersonalSearchResults } from './usePersonalSearchResults'
import {
  getSearchResultsPresentation,
  type SearchResultsSnapshot,
} from './searchResultsPresentation'
import Box, { HStack, TouchableBox, usePageBottomInset } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Paragraph from '~common/ui/Paragraph'
import Text from '~common/ui/Text'
import type { SearchSortOrder } from '~features/resources/bibleSearchAccess'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { appLogger } from '~helpers/agentObservability'
import type { StrongLexiconSearchResult } from '~features/resources/strongLexiconAccess'
import type { SearchAnalyticsEvent } from '~features/resources/searchAnalyticsAccess'
import useBibleVerses from '~features/resources/useBibleVerses'
import { removeBreakLines } from '~helpers/utils'
import SearchEmptyState from '~features/search/SearchEmptyState'
import { useOpenStudyObject } from '~features/studyRelations/useOpenStudyObject'
import type { RootState } from '~redux/modules/reducer'
import { useSelector } from 'react-redux'
import {
  searchFiltersAtom,
  SearchSection,
  type SearchCanon,
  type SearchFilters,
} from '~state/searchFilters'
import {
  DEFAULT_BIBLE_VERSION_FILTER,
  resolveSearchVersionFilter,
} from '~state/searchVersionFilter'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import { offlineResourceRegistry } from '~features/resources/resourceAvailability'
import { resourcesLanguageAtom } from '~state/resourcesLanguage'
import SharedSearchEntityResultRow from './shared/SearchEntityResultRow'
import { allSearchItemFilters, searchItemFilterOrder } from './shared/SearchItemFilterBar'
import SearchFacetBar from './shared/SearchFacetBar'
import SearchSectionBlock, {
  SEARCH_SECTION_LOAD_MORE_COUNT,
  SEARCH_SECTION_PREVIEW_LIMIT,
  SearchResultSeparator,
} from './shared/SearchSectionBlock'
import { type DictionarySearchRow, type NaveSearchItemRow } from './shared/searchItems'
import type { SearchEntityResult } from './shared/searchResultTypes'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import {
  getSearchResultsModel,
  getSearchFacets,
  getSectionsForFacet,
  SEARCH_MIN_QUERY_LENGTH,
  type SQLiteSearchResultSection,
  type SearchFacetId,
  type SearchSectionId,
} from './searchResultsModel'
import { localQueryOptions, staticResourceQueryOptions } from '~helpers/queryOptions'
import { getBibleViewParamsForReferenceSegment } from './searchNavigation'
import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import { resourceQueryKeys } from '~helpers/resourceQueryKeys'
import { createOfflineCopyDownloadItem } from '~helpers/downloadItemFactory'
import useConnection from '~helpers/useConnection'
import {
  resourceFailureFromAccessError,
  resourceFailureFromAvailability,
  resourceFailureFromStrongModuleAvailability,
} from '~features/resources/resourceFailure'
import PassageSearchFiltersSheet from './PassageSearchFiltersSheet'
import type { SheetRef } from '~common/sheet'
import SearchSourceFiltersSheet from './SearchSourceFiltersSheet'
import SearchFiltersTrigger from './SearchFiltersTrigger'
import { createStrongIdentity } from '~helpers/strongIdentities'
import {
  getOpenedResultAnalytics,
  getPassageMatchAnalytics,
  getPublicSearchResultCounts,
  getPublicSearchSources,
  getSearchAnalyticsInputKind,
} from './searchAnalyticsModel'
import { createSearchExperienceController } from './searchExperience'
import {
  useHeaderRowPadding,
  useWorkspaceHeaderInset,
} from '~features/app-switcher/workspaceHeaderInset'
import { useWindowHeader, WindowHeaderRow } from '~features/app-switcher/WindowHeader'
import { windowDragRegion } from '~features/app-switcher/windowChrome'
type Props = {
  searchValue: string
  setSearchValue: (value: string) => void
  initialDraft?: string
  draftKey?: object
  onSaveDraft?: (draft: string) => void
  initialFilters?: SearchFilters
  onFiltersChange?: (filters: SearchFilters) => void
}

const MIN_SEARCH_LENGTH = SEARCH_MIN_QUERY_LENGTH
const SEARCH_ALPHABET_FOOTER_HEIGHT = 70

type DictionaryRow = DictionarySearchRow
type NaveRow = NaveSearchItemRow

const useKeyboardFooterBottom = (footerHeight: number) => {
  const insets = useSafeAreaInsets()
  const keyboardHeight = useKeyboardState(state => state.height)
  const isKeyboardVisible = useKeyboardState(state => state.isVisible)
  const bottom = isKeyboardVisible ? Math.max(0, keyboardHeight - insets.bottom - footerHeight) : 0

  return bottom
}

const SQLiteSearchScreen = ({
  searchValue,
  setSearchValue,
  initialFilters,
  initialDraft,
  draftKey,
  onSaveDraft,
  onFiltersChange,
}: Props) => {
  const workspaceHeaderInset = useWorkspaceHeaderInset()
  const headerRowPadding = useHeaderRowPadding()
  const isWindowHeader = useWindowHeader()
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const keyboardFooterBottom = useKeyboardFooterBottom(SEARCH_ALPHABET_FOOTER_HEIGHT)
  const bottomInset = usePageBottomInset()
  const openCatalogTab = useOpenInNewTab()
  const openStudyObject = useOpenStudyObject()
  const pushRouteOnce = usePushRouteOnce()
  const resources = useResourceAccess()
  const isConnected = useConnection()
  const defaultBibleVersion = useDefaultBibleVersion()
  const bookIntroductionsAvailable = useBookIntroductionsAvailable()
  const resourcesLanguage = useAtomValue(resourcesLanguageAtom)
  const notes = useSelector((state: RootState) => state.user.bible.notes)
  const links = useSelector((state: RootState) => state.user.bible.links)
  const studies = useSelector((state: RootState) => state.user.bible.studies)

  // Global persisted filters — read once at mount, write on every change
  const globalFilters = useAtomValue(searchFiltersAtom)
  const setGlobalFilters = useSetAtom(searchFiltersAtom)
  const startingFilters = initialFilters ?? globalFilters

  const [previousSearch, setPreviousSearch] = useState<SearchResultsSnapshot | null>(null)
  const [visibleCounts, setVisibleCounts] = useState<Partial<Record<SearchSectionId, number>>>({})
  const [selectedFacet, setSelectedFacet] = useState<SearchFacetId>('all')
  const [strongLetter, setStrongLetter] = useState('a')
  const [dictionaryLetter, setDictionaryLetter] = useState('a')
  const [naveLetter, setNaveLetter] = useState('a')
  const [section, _setSection] = useState<SearchSection>(startingFilters.section)
  const [canon, _setCanon] = useState<SearchCanon>(startingFilters.canon)
  const [book, _setBook] = useState(startingFilters.book)
  const [selectedVersion, _setSelectedVersion] = useState(
    startingFilters.selectedVersion || DEFAULT_BIBLE_VERSION_FILTER
  )
  const resolvedSelectedVersion = resolveSearchVersionFilter(selectedVersion, defaultBibleVersion)
  const [sortOrder, _setSortOrder] = useState<SearchSortOrder>(startingFilters.sortOrder)
  const [itemFilters, _setItemFilters] = useState(() =>
    normalizeSearchItemFilters(startingFilters.itemFilters, startingFilters.discoveryScope)
  )
  const searchOriginRef = useRef<'typed' | 'example'>('typed')
  const [initialSearchStartedAt] = useState(Date.now)
  const searchStartedAtRef = useRef(initialSearchStartedAt)
  const searchStartedOnlineRef = useRef(isConnected)
  const recordedSearchKeyRef = useRef('')
  const recordedOpenKeyRef = useRef('')
  const sourceFiltersRef = useRef<SheetRef>(null)
  const passageFiltersRef = useRef<SheetRef>(null)
  const searchInputRef = useRef<TextInput>(null)
  // The desktop app's ⌘F opens this tab and asks for the cursor in its field.
  useSearchFocusRequest(searchInputRef)
  const activeItemFilterTypes = searchItemFilterOrder.filter(itemType => itemFilters[itemType])
  const singleActiveItemType =
    activeItemFilterTypes.length === 1 ? activeItemFilterTypes[0] : undefined
  const browseItemType =
    singleActiveItemType !== 'passages' && singleActiveItemType !== 'meaning'
      ? singleActiveItemType
      : undefined
  const isSoloPaginatedSection = (sectionId: SearchSectionId) =>
    singleActiveItemType === sectionId &&
    (sectionId === 'passages' ||
      sectionId === 'meaning' ||
      sectionId === 'strong' ||
      sectionId === 'dictionary' ||
      sectionId === 'nave')

  const strongAvailabilityQuery = useQuery({
    queryKey: [
      ...resourceQueryKeys.strongLexiconAvailability(
        getSimpleStrongModuleId(resourcesLanguage.STRONG)
      ),
      isConnected,
    ],
    queryFn: async () => ({
      availability: await getPrimaryStrongLexiconAvailability(
        resources.strongLexicon,
        resourcesLanguage.STRONG
      ),
      recoveries: await resources.strongLexicon.getModuleRecoveryActions?.(
        getSimpleStrongModuleId(resourcesLanguage.STRONG)
      ),
    }),
    networkMode: 'always',
    staleTime: Infinity,
    enabled: browseItemType === 'strong',
  })
  const dictionaryAvailabilityQuery = useQuery({
    queryKey: [
      ...resourceQueryKeys.offlineDatabaseAvailability(
        'DICTIONNAIRE',
        resourcesLanguage.DICTIONNAIRE
      ),
      isConnected,
    ],
    queryFn: () =>
      resources.dictionary.getAvailability?.(resourcesLanguage.DICTIONNAIRE) ??
      Promise.resolve({ status: 'available' as const }),
    networkMode: 'always',
    staleTime: Infinity,
    enabled: browseItemType === 'dictionary',
  })
  const naveAvailabilityQuery = useQuery({
    queryKey: [
      ...resourceQueryKeys.offlineDatabaseAvailability('NAVE', resourcesLanguage.NAVE),
      isConnected,
    ],
    queryFn: () =>
      resources.nave.getAvailability?.(resourcesLanguage.NAVE) ??
      Promise.resolve({ status: 'available' as const }),
    networkMode: 'always',
    staleTime: Infinity,
    enabled: browseItemType === 'nave',
  })

  const { searchableVersions, ...passageChoices } = usePassageFilterChoices(
    canon,
    resolvedSelectedVersion
  )
  const searchableVersionsKey = searchableVersions.join('\u0000')
  const searchExperience = createSearchExperienceController(
    {
      readFilters: () => ({ section, canon, book, selectedVersion, sortOrder, itemFilters }),
      searchableVersions: () => searchableVersions,
      defaultBibleVersion: () => defaultBibleVersion,
      writeSection: _setSection,
      writeCanon: _setCanon,
      writeBook: _setBook,
      writeSelectedVersion: _setSelectedVersion,
      writeSortOrder: _setSortOrder,
      writeItemFilters: value => _setItemFilters(normalizeSearchItemFilters(value)),
      persist: patch => {
        setGlobalFilters(previous => ({ ...previous, ...patch }))
        onFiltersChange?.({
          section,
          canon,
          book,
          selectedVersion,
          sortOrder,
          itemFilters,
          ...patch,
          discoveryScope: undefined,
        })
      },
    },
    searchItemFilterOrder,
    allSearchItemFilters
  )
  const setSection = searchExperience.setSection
  const setBook = searchExperience.setBook
  const setSelectedVersion = searchExperience.selectVersion
  const setSortOrder = searchExperience.setSortOrder
  const setCanon = searchExperience.selectCanon
  const toggleItemFilter = searchExperience.toggleItemFilter
  const resetItemFilters = searchExperience.resetItemFilters
  const increaseVisibleCount = (sectionId: SearchSectionId) => {
    setVisibleCounts(prev => ({
      ...prev,
      [sectionId]:
        (prev[sectionId] || SEARCH_SECTION_PREVIEW_LIMIT) + SEARCH_SECTION_LOAD_MORE_COUNT,
    }))
  }

  const hasSearchableVersions = searchableVersions.length > 0
  const reconcileSelectedVersion = useEffectEvent(() => {
    searchExperience.reconcileSelectedVersion()
  })

  useEffect(() => {
    reconcileSelectedVersion()
  }, [canon, defaultBibleVersion, searchableVersionsKey, resolvedSelectedVersion, selectedVersion])

  useEffect(() => {
    setVisibleCounts({})
  }, [searchValue])

  const { noteResults, linkResults, studyResults } = usePersonalSearchResults(
    searchValue,
    browseItemType,
    itemFilters,
    notes,
    links,
    studies,
    t
  )

  const {
    trimmedSearchValue,
    strongReference,
    isBibleReference,
    shouldSearchPassages,
    passageQuery,
    semanticPassageQuery,
    canSearchSemantic,
    isSemanticSearching,
    semanticSearchError,
    passages,
    passageCount,
    meaningPassages,
    meaningCount,
    isSearching,
    searchError,
  } = usePassageSearch({
    searchValue,
    version: resolvedSelectedVersion,
    searchLanguage: resourcesLanguage.NAVE,
    enabled: itemFilters.passages,
    meaningEnabled: itemFilters.meaning,
    section,
    canon,
    book,
    sortOrder,
  })

  const shouldSearchStrong =
    itemFilters.strong &&
    (browseItemType === 'strong' || trimmedSearchValue.length >= MIN_SEARCH_LENGTH)
  const strongQuery = useInfiniteQuery({
    queryKey: [
      'sqlite-strong-search',
      resourcesLanguage.STRONG,
      browseItemType,
      trimmedSearchValue,
      strongLetter,
    ],
    queryFn: async ({ pageParam, signal }) => {
      // Keep conditional option construction outside try/catch: React Compiler
      // otherwise skips memoization for the entire search screen.
      const options = {
        signal,
        language: resourcesLanguage.STRONG,
        limit: 20,
        ...(pageParam ? { cursor: pageParam } : {}),
        ...(browseItemType === 'strong' && !trimmedSearchValue
          ? { prefix: strongLetter }
          : { search: trimmedSearchValue }),
      }
      try {
        if (strongReference) {
          const entries = await resources.strongLexicon.loadPreview(
            [createStrongIdentity(strongReference.number, strongReference.language)],
            resourcesLanguage.STRONG
          )
          return {
            entries: entries.map(entry => ({
              id: entry.id,
              stepCode: entry.stepCode,
              classicStrong: entry.classicStrong,
              language: entry.language,
              original: entry.original,
              transliteration: entry.transliteration,
              gloss: entry.gloss,
            })),
          }
        }
        return await resources.strongLexicon.listEntries(options)
      } catch (error) {
        appLogger.captureError('database', 'search.strong.failed', error)
        throw error
      }
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: page => page.nextCursor,
    enabled: shouldSearchStrong,
    ...searchRateLimitQueryOptions,
    ...staticResourceQueryOptions,
    ...localQueryOptions,
  })
  const strongResults: StrongLexiconSearchResult[] = shouldSearchStrong
    ? (strongQuery.data?.pages.flatMap(page => page.entries) ?? [])
    : []
  const isStrongSearching = shouldSearchStrong && strongQuery.isFetching

  const shouldSearchDictionary =
    itemFilters.dictionary &&
    (browseItemType === 'dictionary' || trimmedSearchValue.length >= MIN_SEARCH_LENGTH)
  const dictionaryQuery = useInfiniteQuery({
    queryKey: [
      'sqlite-dictionary-search',
      resourcesLanguage.DICTIONNAIRE,
      browseItemType,
      trimmedSearchValue,
      dictionaryLetter,
    ],
    queryFn: async ({ pageParam, signal }) => {
      const options = { signal, limit: 20, ...(pageParam ? { cursor: pageParam } : {}) }
      const browseByLetter = browseItemType === 'dictionary' && !trimmedSearchValue
      try {
        if (browseByLetter) {
          return await resources.dictionary.listByLetterPage(
            dictionaryLetter,
            options,
            resourcesLanguage.DICTIONNAIRE
          )
        }
        return await resources.dictionary.searchPage(
          trimmedSearchValue,
          options,
          resourcesLanguage.DICTIONNAIRE
        )
      } catch (error) {
        appLogger.captureError('database', 'search.dictionary.failed', error)
        throw error
      }
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: page => page.nextCursor,
    enabled: shouldSearchDictionary,
    ...searchRateLimitQueryOptions,
    ...staticResourceQueryOptions,
    ...localQueryOptions,
  })
  const dictionaryResults: DictionaryRow[] = shouldSearchDictionary
    ? (dictionaryQuery.data?.pages.flatMap(page => page.entries) ?? [])
    : []
  const isDictionarySearching = shouldSearchDictionary && dictionaryQuery.isFetching

  const shouldSearchNave =
    itemFilters.nave &&
    (browseItemType === 'nave' || trimmedSearchValue.length >= MIN_SEARCH_LENGTH)
  const naveQuery = useInfiniteQuery({
    queryKey: [
      'sqlite-nave-search',
      resourcesLanguage.NAVE,
      browseItemType,
      trimmedSearchValue,
      naveLetter,
    ],
    queryFn: async ({ pageParam, signal }) => {
      const options = { signal, limit: 20, ...(pageParam ? { cursor: pageParam } : {}) }
      const browseByLetter = browseItemType === 'nave' && !trimmedSearchValue
      try {
        if (browseByLetter) {
          return await resources.nave.listByLetterPage(naveLetter, options, resourcesLanguage.NAVE)
        }
        return await resources.nave.searchPage(trimmedSearchValue, options, resourcesLanguage.NAVE)
      } catch (error) {
        appLogger.captureError('database', 'search.nave.failed', error)
        throw error
      }
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: page => page.nextCursor,
    enabled: shouldSearchNave,
    ...searchRateLimitQueryOptions,
    ...staticResourceQueryOptions,
    ...localQueryOptions,
  })
  const naveResults: NaveRow[] = shouldSearchNave
    ? (naveQuery.data?.pages.flatMap(page => page.topics) ?? [])
    : []
  const isNaveSearching = shouldSearchNave && naveQuery.isFetching

  const rateLimitNotice = getSearchRateLimitNotice([
    ...(shouldSearchPassages ? [passageQuery] : []),
    ...(canSearchSemantic ? [semanticPassageQuery] : []),
    ...(shouldSearchStrong ? [strongQuery] : []),
    ...(shouldSearchDictionary ? [dictionaryQuery] : []),
    ...(shouldSearchNave ? [naveQuery] : []),
  ])

  const activeCatalogScopes = catalogScopes.filter(type => itemFilters[type])
  const catalog = useCatalogSearch(
    searchValue,
    undefined,
    activeCatalogScopes.length > 0 &&
      (!!browseItemType || searchValue.trim().length >= MIN_SEARCH_LENGTH),
    activeCatalogScopes
  )
  const catalogSelection = useSelectCatalogResult(tab =>
    openCatalogTab(tab, { autoRedirect: true })
  )
  const catalogResults: SearchEntityResult[] = catalog.items.map(item => ({
    id: item.id,
    title: item.title,
    subtitle: item.subtitle,
    type: item.type,
    iconType: item.type,
    catalogResult: item,
  }))
  // A book named alone also offers its introduction, with the Bible references (ADR-0121).
  const bookIntroductionResults = bookIntroductionsAvailable
    ? findBookIntroductions(searchValue, t).map(book =>
        getBookIntroductionSearchItem(book, defaultBibleVersion, t)
      )
    : []
  const currentSearchModel = getSearchResultsModel({
    catalogResults,
    bookIntroductionResults,
    catalogErrors: catalog.errors,
    query: searchValue,
    debouncedQuery: searchValue,
    browseItemType,
    itemFilters,
    noteResults,
    linkResults,
    studyResults,
    strongResults,
    dictionaryResults,
    naveResults,
    passageResults: passages,
    totalPassageCount: passageCount,
    meaningResults: meaningPassages,
    totalMeaningCount: meaningCount,
    semanticSearchError,
    searchError,
    loading: {
      catalog: catalog.loading,
      passages: isSearching,
      meaning: isSemanticSearching,
      notes: false,
      links: false,
      studies: false,
      strong: isStrongSearching,
      dictionary: isDictionarySearching,
      nave: isNaveSearching,
    },
    t,
  })
  const searchContext = JSON.stringify([
    section,
    canon,
    book,
    resolvedSelectedVersion,
    sortOrder,
    itemFilters,
    resourcesLanguage,
    i18n.language,
    isConnected,
  ])
  const currentSnapshot = { query: searchValue, context: searchContext, model: currentSearchModel }
  const displayedSearch = getSearchResultsPresentation(currentSnapshot, previousSearch)
  const isShowingPreviousResults = displayedSearch !== currentSnapshot
  useEffect(() => {
    if (previousSearch && !isShowingPreviousResults) setPreviousSearch(null)
  }, [previousSearch, isShowingPreviousResults])
  const searchModel = displayedSearch.model
  const searchFacets = getSearchFacets(searchModel.sections)
  const publicSearchSources = getPublicSearchSources(itemFilters)
  const publicResultCounts = getPublicSearchResultCounts(currentSearchModel.sections)
  const passageMatchAnalytics = getPassageMatchAnalytics([...passages, ...meaningPassages])
  const publicSearchErrorCount = [
    itemFilters.passages && passageQuery.isError,
    itemFilters.meaning && semanticPassageQuery.isError,
    itemFilters.strong && strongQuery.isError,
    itemFilters.dictionary && dictionaryQuery.isError,
    itemFilters.nave && naveQuery.isError,
  ].filter(Boolean).length
  const isPublicSearchLoading =
    isSearching ||
    isSemanticSearching ||
    isStrongSearching ||
    isDictionarySearching ||
    isNaveSearching
  const searchAnalyticsOutcome: SearchAnalyticsEvent['outcome'] = publicSearchErrorCount
    ? publicResultCounts.total
      ? 'partial_error'
      : 'error'
    : publicResultCounts.total
      ? 'success'
      : 'zero_results'
  const searchAnalyticsKey = JSON.stringify([
    trimmedSearchValue,
    publicSearchSources,
    resolvedSelectedVersion,
    section,
    canon,
    book,
    sortOrder,
  ])
  const searchAnalyticsLanguage = resourcesLanguage.NAVE === 'en' ? 'en' : 'fr'
  const resetSearchAnalytics = useEffectEvent(() => {
    searchStartedAtRef.current = Date.now()
    searchStartedOnlineRef.current = isConnected
    recordedSearchKeyRef.current = ''
    recordedOpenKeyRef.current = ''
  })

  useEffect(() => {
    resetSearchAnalytics()
    // Reconnecting must not upload a search that started offline.
  }, [searchAnalyticsKey])

  const createSearchAnalyticsEvent = (
    event: SearchAnalyticsEvent['event'],
    openedItem?: SearchEntityResult
  ): SearchAnalyticsEvent | undefined => {
    if (
      !isConnected ||
      !searchStartedOnlineRef.current ||
      !trimmedSearchValue ||
      trimmedSearchValue.length < MIN_SEARCH_LENGTH ||
      !publicSearchSources.length
    ) {
      return undefined
    }

    const opened = openedItem
      ? getOpenedResultAnalytics(openedItem, searchModel.sections)
      : undefined
    if (openedItem && !opened) return undefined

    return {
      event,
      query: trimmedSearchValue,
      language: searchAnalyticsLanguage,
      origin: searchOriginRef.current,
      inputKind: getSearchAnalyticsInputKind({
        query: trimmedSearchValue,
        isBibleReference,
        isStrongReference: Boolean(strongReference),
        strongResults,
      }),
      sources: publicSearchSources,
      versionIds:
        (itemFilters.passages || itemFilters.meaning) && resolvedSelectedVersion
          ? [resolvedSelectedVersion]
          : [],
      outcome: searchAnalyticsOutcome,
      resultCounts: publicResultCounts,
      matchKind: passageMatchAnalytics.matchKind,
      ...(passageMatchAnalytics.topicId ? { topicId: passageMatchAnalytics.topicId } : {}),
      durationMs: Math.max(0, Date.now() - searchStartedAtRef.current),
      ...(opened
        ? {
            clickedResultType: opened.type,
            ...(opened.key ? { clickedResultKey: opened.key } : {}),
            clickedRank: opened.rank,
          }
        : {}),
    }
  }

  const recordSearchPerformed = () => {
    if (recordedSearchKeyRef.current === searchAnalyticsKey) return
    const event = createSearchAnalyticsEvent('search_performed')
    if (!event) return
    recordedSearchKeyRef.current = searchAnalyticsKey
    void resources.searchAnalytics.record(event).catch(() => undefined)
  }

  const recordResultOpened = (item: SearchEntityResult) => {
    if (recordedOpenKeyRef.current === searchAnalyticsKey) return
    const event = createSearchAnalyticsEvent('result_opened', item)
    if (!event) return
    recordSearchPerformed()
    recordedOpenKeyRef.current = searchAnalyticsKey
    void resources.searchAnalytics.record(event).catch(() => undefined)
  }

  const recordSettledSearch = useEffectEvent(recordSearchPerformed)

  useEffect(() => {
    if (isPublicSearchLoading) return
    const timeout = setTimeout(recordSettledSearch, 600)
    return () => clearTimeout(timeout)
  }, [isPublicSearchLoading, searchAnalyticsKey, publicResultCounts.total, publicSearchErrorCount])
  const effectiveSelectedFacet = searchFacets.some(facet => facet.id === selectedFacet)
    ? selectedFacet
    : 'all'
  const visibleSearchSections = getSectionsForFacet(searchModel.sections, effectiveSelectedFacet)
  const shouldShowFacets =
    !browseItemType &&
    searchValue.trim().length >= MIN_SEARCH_LENGTH &&
    trimmedSearchValue.length >= MIN_SEARCH_LENGTH &&
    searchFacets.length > 1
  const activePassageFilterCount = [
    selectedVersion !== DEFAULT_BIBLE_VERSION_FILTER,
    section !== '',
    canon !== '',
    book !== 0,
    sortOrder !== 'relevance',
  ].filter(Boolean).length
  const sourceFilterCount =
    (activeItemFilterTypes.length === searchItemFilterOrder.length
      ? 0
      : activeItemFilterTypes.length) + activePassageFilterCount

  const resetPassageFilters = searchExperience.resetPassageFilters

  const updateSearchValue = (value: string, origin: 'typed' | 'example' = 'typed') => {
    if (origin === 'example') searchExperience.resetAllFilters()
    setPreviousSearch(value.trim() ? displayedSearch : null)
    searchOriginRef.current = origin
    setSelectedFacet('all')
    setSearchValue(value)
  }

  const dismissSearchInput = () => {
    searchInputRef.current?.blur()
    Keyboard.dismiss()
  }

  function renderSemanticStatus(): ReactNode {
    if (semanticSearchError)
      return (
        <TouchableBox
          className="px-[20px] py-[12px]"
          onPress={() => void semanticPassageQuery.refetch()}
        >
          <Text className="text-grey">{semanticSearchError}</Text>
          <Text className="text-link">{t('Réessayer')}</Text>
        </TouchableBox>
      )
    return null
  }

  function renderPassageError(): ReactNode {
    const recoveryIdentity = { kind: 'bible', versionId: defaultBibleVersion } as const
    const recoveryFileSize = Math.max(
      1,
      Math.round(createOfflineCopyDownloadItem(recoveryIdentity).estimatedSize / 1_000_000)
    )

    if (searchError) {
      return (
        <ResourceUnavailableView
          identity={recoveryIdentity}
          title={t('resource.search.temporarilyUnavailable')}
          fileSize={recoveryFileSize}
          failure={resourceFailureFromAccessError(passageQuery.error)}
          size="small"
          onRetry={() => {
            void offlineResourceRegistry.reconcileAll()
            void passageQuery.refetch()
          }}
        />
      )
    }

    if (!hasSearchableVersions) {
      return (
        <ResourceUnavailableView
          identity={recoveryIdentity}
          title={t('resource.search.offlineCopyNeeded')}
          offlineTitle={t('resource.search.temporarilyUnavailable')}
          fileSize={recoveryFileSize}
          failure={{ cause: 'offline-copy-required', recoveries: ['acquire-offline-copy'] }}
          size="small"
          onRetry={() => {
            void offlineResourceRegistry.reconcileAll()
            void passageQuery.refetch()
          }}
        />
      )
    }

    return null
  }

  const openSearchItem = (item: SearchEntityResult) => {
    dismissSearchInput()
    if (!isShowingPreviousResults) recordResultOpened(item)
    if (item.catalogResult?.route) {
      pushRouteOnce(item.catalogResult.route)
      return
    }
    if (item.catalogResult) {
      void catalogSelection.select({ ...item.catalogResult.tab, id: generateUUID() })
      return
    }
    if (initialFilters?.openResultsInNewTabs) {
      const tab = getTabForSearchResult(item, defaultBibleVersion)
      if (tab) {
        openCatalogTab(tab, { autoRedirect: true })
        return
      }
    }
    openStudyObject(item)
  }

  const renderBrowseAlphabet = () => {
    if (searchValue.trim()) return null

    switch (browseItemType) {
      case 'strong':
        return <AlphabetList letter={strongLetter} setLetter={setStrongLetter} />
      case 'dictionary':
        return (
          <AlphabetList
            color="secondary"
            letter={dictionaryLetter}
            setLetter={setDictionaryLetter}
          />
        )
      case 'nave':
        return <AlphabetList color="quint" letter={naveLetter} setLetter={setNaveLetter} />
      default:
        return null
    }
  }
  const browseAlphabet = renderBrowseAlphabet()
  const shouldRenderSearchList = searchModel.shouldRenderSearchList
  const alphabetFooterInset = browseAlphabet ? SEARCH_ALPHABET_FOOTER_HEIGHT : 0
  const listBottomInset = alphabetFooterInset + keyboardFooterBottom
  // The page runs under the home indicator and the tab bar: the list's end clears them too.
  const listFooterHeight = listBottomInset + bottomInset

  const renderBrowseDatabaseState = () => {
    if (browseItemType === 'strong' && (strongAvailabilityQuery.isError || strongQuery.isError)) {
      return (
        <ResourceUnavailableView
          identity={{
            kind: 'strong-lexicon-module',
            moduleId: getSimpleStrongModuleId(resourcesLanguage.STRONG),
          }}
          title={t('resource.strong.temporarilyUnavailable')}
          fileSize={35}
          failure={resourceFailureFromAccessError(
            strongQuery.error ?? strongAvailabilityQuery.error
          )}
          size="small"
          onRetry={() => {
            void strongAvailabilityQuery.refetch()
            void strongQuery.refetch()
          }}
        />
      )
    }

    if (
      browseItemType === 'dictionary' &&
      (dictionaryAvailabilityQuery.isError || dictionaryQuery.isError)
    ) {
      return (
        <ResourceUnavailableView
          identity={{
            kind: 'database',
            databaseId: 'DICTIONNAIRE',
            language: resourcesLanguage.DICTIONNAIRE,
          }}
          title={t('resource.dictionary.temporarilyUnavailable')}
          fileSize={22}
          failure={resourceFailureFromAccessError(
            dictionaryQuery.error ?? dictionaryAvailabilityQuery.error
          )}
          size="small"
          onRetry={() => {
            void dictionaryAvailabilityQuery.refetch()
            void dictionaryQuery.refetch()
          }}
        />
      )
    }

    if (browseItemType === 'nave' && (naveAvailabilityQuery.isError || naveQuery.isError)) {
      return (
        <ResourceUnavailableView
          identity={{ kind: 'database', databaseId: 'NAVE', language: resourcesLanguage.NAVE }}
          title={t('resource.nave.temporarilyUnavailable')}
          fileSize={7}
          failure={resourceFailureFromAccessError(naveQuery.error ?? naveAvailabilityQuery.error)}
          size="small"
          onRetry={() => {
            void naveAvailabilityQuery.refetch()
            void naveQuery.refetch()
          }}
        />
      )
    }

    if (
      browseItemType === 'strong' &&
      strongAvailabilityQuery.data &&
      strongAvailabilityQuery.data.availability.status !== 'available'
    ) {
      return (
        <ResourceUnavailableView
          identity={{
            kind: 'strong-lexicon-module',
            moduleId: getSimpleStrongModuleId(resourcesLanguage.STRONG),
          }}
          title={t('resource.strong.offlineCopyNeeded')}
          offlineTitle={t('resource.strong.temporarilyUnavailable')}
          fileSize={35}
          size="small"
          failure={resourceFailureFromStrongModuleAvailability(
            strongAvailabilityQuery.data.availability,
            strongAvailabilityQuery.data.recoveries
          )}
          onRetry={() => {
            void strongAvailabilityQuery.refetch()
            void strongQuery.refetch()
          }}
        />
      )
    }

    if (
      browseItemType === 'dictionary' &&
      dictionaryAvailabilityQuery.data?.status === 'unavailable'
    ) {
      return (
        <ResourceUnavailableView
          identity={{
            kind: 'database',
            databaseId: 'DICTIONNAIRE',
            language: resourcesLanguage.DICTIONNAIRE,
          }}
          title={t('resource.dictionary.offlineCopyNeeded')}
          offlineTitle={t('resource.dictionary.temporarilyUnavailable')}
          fileSize={22}
          size="small"
          failure={resourceFailureFromAvailability(dictionaryAvailabilityQuery.data)}
          onRetry={() => {
            void dictionaryAvailabilityQuery.refetch()
            void dictionaryQuery.refetch()
          }}
        />
      )
    }

    if (browseItemType === 'nave' && naveAvailabilityQuery.data?.status === 'unavailable') {
      return (
        <ResourceUnavailableView
          identity={{ kind: 'database', databaseId: 'NAVE', language: resourcesLanguage.NAVE }}
          title={t('resource.nave.offlineCopyNeeded')}
          offlineTitle={t('resource.nave.temporarilyUnavailable')}
          fileSize={7}
          size="small"
          failure={resourceFailureFromAvailability(naveAvailabilityQuery.data)}
          onRetry={() => {
            void naveAvailabilityQuery.refetch()
            void naveQuery.refetch()
          }}
        />
      )
    }

    return null
  }

  const renderSoloEmptyState = () => {
    const hasSearch = searchValue.trim().length > 0

    switch (browseItemType) {
      case 'commentary':
      case 'plan':
      case 'timeline':
      case 'person':
      case 'place':
      case 'video':
        return <Text className="p-[20px] text-grey">{t('commandPalette.noResults')}</Text>
      case 'notes':
        return (
          <Empty
            icon={require('~assets/images/empty-state-icons/note.svg')}
            message={hasSearch ? t('Aucune note trouvée') : t('Aucune note')}
          />
        )
      case 'links':
        return (
          <Empty
            icon={require('~assets/images/empty-state-icons/link.svg')}
            message={hasSearch ? t('Aucun lien trouvé') : t('Aucun lien')}
          />
        )
      case 'studies':
        return (
          <Empty
            icon={require('~assets/images/empty-state-icons/study.svg')}
            message={hasSearch ? t('Aucune étude trouvée') : t('Aucune étude...')}
          />
        )
      case 'strong':
        return (
          <Empty
            icon={require('~assets/images/empty-state-icons/word.svg')}
            message={t('Aucune strong trouvée...')}
          />
        )
      case 'dictionary':
        return (
          <Empty
            icon={require('~assets/images/empty-state-icons/word.svg')}
            message={t('Aucun mot trouvé...')}
          />
        )
      case 'nave':
        return (
          <Empty
            icon={require('~assets/images/empty-state-icons/word.svg')}
            message={t('Aucun mot trouvé...')}
          />
        )
      default:
        return <SearchNoResultsState query={searchValue} />
    }
  }

  const passageFilterProps = {
    defaultVersionValue: DEFAULT_BIBLE_VERSION_FILTER,
    section,
    canon,
    book,
    selectedVersion,
    sortOrder,
    ...passageChoices,
    onSectionChange: setSection,
    onCanonChange: setCanon,
    onBookChange: setBook,
    onVersionChange: setSelectedVersion,
    onSortOrderChange: setSortOrder,
    onReset: resetPassageFilters,
  }
  const sourceFilterProps = {
    itemFilters,
    passageFilterCount: activePassageFilterCount,
    onToggle: toggleItemFilter,
    onReset: resetItemFilters,
    onOpenPassageFilters: () => passageFiltersRef.current?.present(),
  }

  function renderContent(): ReactNode {
    if (searchModel.isLoading && !searchModel.sections.some(section => section.items.length)) {
      return <SearchSpinner fill />
    }
    const browseDatabaseState = renderBrowseDatabaseState()

    if (browseDatabaseState) {
      return browseDatabaseState
    }

    if (shouldRenderSearchList) {
      const soloPaginatedSection =
        visibleSearchSections.length === 1 && isSoloPaginatedSection(visibleSearchSections[0].id)
          ? visibleSearchSections[0]
          : undefined

      const renderSearchResult = (item: SearchEntityResult) =>
        item.referenceSegment ? (
          <ReferenceSearchResultRow
            key={item.id}
            item={item}
            onOpen={() => {
              dismissSearchInput()
              if (!isShowingPreviousResults) recordResultOpened(item)
            }}
          />
        ) : (
          <SharedSearchEntityResultRow
            key={item.id}
            item={item}
            onPress={() => openSearchItem(item)}
            actions={item.passage ? <PassageActionButtons item={item} /> : undefined}
          />
        )

      const fetchNextPage = (sectionId: SearchSectionId) => {
        if (isShowingPreviousResults) return
        if (
          sectionId === 'meaning' &&
          semanticPassageQuery.hasNextPage &&
          !semanticPassageQuery.isFetchingNextPage
        )
          void semanticPassageQuery.fetchNextPage()
        if (
          sectionId === 'passages' &&
          passageQuery.hasNextPage &&
          !passageQuery.isFetchingNextPage
        ) {
          void passageQuery.fetchNextPage()
        }
        if (sectionId === 'strong' && strongQuery.hasNextPage && !strongQuery.isFetchingNextPage) {
          void strongQuery.fetchNextPage()
        }
        if (
          sectionId === 'dictionary' &&
          dictionaryQuery.hasNextPage &&
          !dictionaryQuery.isFetchingNextPage
        ) {
          void dictionaryQuery.fetchNextPage()
        }
        if (sectionId === 'nave' && naveQuery.hasNextPage && !naveQuery.isFetchingNextPage) {
          void naveQuery.fetchNextPage()
        }
      }

      const isSectionLoading = (sectionId: SearchSectionId) =>
        (isCatalogScope(sectionId) &&
          (catalog.loading.includes(sectionId) || catalogSelection.loading)) ||
        (sectionId === 'passages' && isSearching) ||
        (sectionId === 'meaning' && isSemanticSearching) ||
        (sectionId === 'strong' && isStrongSearching) ||
        (sectionId === 'dictionary' && isDictionarySearching) ||
        (sectionId === 'nave' && isNaveSearching)

      const sectionHasMore = (sectionId: SearchSectionId) =>
        (sectionId === 'passages' && passageQuery.hasNextPage) ||
        (sectionId === 'meaning' && semanticPassageQuery.hasNextPage) ||
        (sectionId === 'strong' && strongQuery.hasNextPage) ||
        (sectionId === 'dictionary' && dictionaryQuery.hasNextPage) ||
        (sectionId === 'nave' && naveQuery.hasNextPage)

      const passageFilterAction = (
        <SearchFiltersTrigger
          initialScreen="passages"
          activeCount={activePassageFilterCount}
          passages={passageFilterProps}
          sources={sourceFilterProps}
        >
          <TouchableBox
            className="overflow-hidden border-continuous items-center justify-center min-h-[40px] px-[8px]"
            accessibilityLabel={t('Filtrer')}
            onPress={() => passageFiltersRef.current?.present()}
          >
            <FeatherIcon
              name="sliders"
              size={15}
              color={activePassageFilterCount ? 'primary' : 'tertiary'}
            />
          </TouchableBox>
        </SearchFiltersTrigger>
      )

      if (soloPaginatedSection) {
        return (
          <FlatList
            contentContainerStyle={pageContentStyle}
            keyboardShouldPersistTaps="handled"
            renderScrollComponent={props => (
              <KeyboardAwareScrollView
                {...props}
                keyboardShouldPersistTaps="handled"
                bottomOffset={listBottomInset}
                disableScrollOnKeyboardHide
              />
            )}
            style={{
              flex: 1,
              backgroundColor: theme.colors.reverse,
            }}
            ListFooterComponent={
              listFooterHeight ? (
                <Box
                  className="overflow-hidden border-continuous"
                  style={{ height: listFooterHeight }}
                />
              ) : null
            }
            removeClippedSubviews
            data={soloPaginatedSection.items}
            keyExtractor={item => item.id}
            renderItem={({ item }) => renderSearchResult(item)}
            ItemSeparatorComponent={SearchResultSeparator}
            onEndReachedThreshold={0.4}
            onEndReached={() => fetchNextPage(soloPaginatedSection.id)}
            ListHeaderComponent={
              <SearchSectionBlock
                section={soloPaginatedSection}
                visibleCount={0}
                onLoadMore={() => undefined}
                onPressItem={openSearchItem}
                statusMessage={
                  soloPaginatedSection.id === 'passages'
                    ? renderPassageError()
                    : soloPaginatedSection.id === 'meaning'
                      ? renderSemanticStatus()
                      : null
                }
                isLoading={!isShowingPreviousResults && isSectionLoading(soloPaginatedSection.id)}
                hasMore={!isShowingPreviousResults && sectionHasMore(soloPaginatedSection.id)}
                showLoadMoreButton={false}
                headerAction={
                  soloPaginatedSection.id === 'passages' || soloPaginatedSection.id === 'meaning'
                    ? passageFilterAction
                    : undefined
                }
                renderItems={false}
              />
            }
          />
        )
      }

      return (
        <FlatList
          contentContainerStyle={pageContentStyle}
          keyboardShouldPersistTaps="handled"
          renderScrollComponent={props => (
            <KeyboardAwareScrollView
              {...props}
              keyboardShouldPersistTaps="handled"
              bottomOffset={listBottomInset}
              disableScrollOnKeyboardHide
            />
          )}
          style={{
            flex: 1,
            backgroundColor: theme.colors.reverse,
          }}
          ListFooterComponent={
            listFooterHeight ? (
              <Box
                className="overflow-hidden border-continuous"
                style={{ height: listFooterHeight }}
              />
            ) : null
          }
          removeClippedSubviews
          data={visibleSearchSections}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (singleActiveItemType) fetchNextPage(singleActiveItemType)
          }}
          keyExtractor={(section: SQLiteSearchResultSection) => section.id}
          ListEmptyComponent={
            searchModel.isLoading ? (
              <SearchSpinner />
            ) : searchModel.showNoResults ? (
              browseItemType ? (
                renderSoloEmptyState()
              ) : (
                <SearchNoResultsState query={searchValue} />
              )
            ) : (
              <SearchEmptyState
                isOnline={isConnected}
                onExamplePress={value => updateSearchValue(value, 'example')}
              />
            )
          }
          renderItem={({ item: section }: { item: SQLiteSearchResultSection }) => (
            <SearchSectionBlock
              section={section}
              visibleCount={
                isSoloPaginatedSection(section.id)
                  ? section.items.length
                  : visibleCounts[section.id] || SEARCH_SECTION_PREVIEW_LIMIT
              }
              onLoadMore={() => {
                const currentVisible = visibleCounts[section.id] || SEARCH_SECTION_PREVIEW_LIMIT
                if (
                  (section.id === 'passages' || section.id === 'meaning') &&
                  currentVisible + SEARCH_SECTION_LOAD_MORE_COUNT >= section.items.length
                )
                  fetchNextPage(section.id)
                increaseVisibleCount(section.id)

                if (
                  section.id === 'strong' &&
                  currentVisible + SEARCH_SECTION_LOAD_MORE_COUNT >= section.items.length &&
                  strongQuery.hasNextPage &&
                  !strongQuery.isFetchingNextPage
                ) {
                  void strongQuery.fetchNextPage()
                }
                if (
                  section.id === 'dictionary' &&
                  currentVisible + SEARCH_SECTION_LOAD_MORE_COUNT >= section.items.length &&
                  dictionaryQuery.hasNextPage &&
                  !dictionaryQuery.isFetchingNextPage
                ) {
                  void dictionaryQuery.fetchNextPage()
                }
                if (
                  section.id === 'nave' &&
                  currentVisible + SEARCH_SECTION_LOAD_MORE_COUNT >= section.items.length &&
                  naveQuery.hasNextPage &&
                  !naveQuery.isFetchingNextPage
                ) {
                  void naveQuery.fetchNextPage()
                }
              }}
              onPressItem={openSearchItem}
              renderItem={renderSearchResult}
              statusMessage={
                isCatalogScope(section.id) && catalog.errors.includes(section.id) ? (
                  <TouchableBox
                    onPress={catalog.retry}
                    accessibilityRole="button"
                    className="px-[20px] py-[12px]"
                  >
                    <Text className="text-link">{t('Réessayer')}</Text>
                  </TouchableBox>
                ) : section.id === 'passages' ? (
                  renderPassageError()
                ) : section.id === 'meaning' ? (
                  renderSemanticStatus()
                ) : null
              }
              isLoading={!isShowingPreviousResults && isSectionLoading(section.id)}
              hasMore={!isShowingPreviousResults && sectionHasMore(section.id)}
              showLoadMoreButton={!isSoloPaginatedSection(section.id)}
              headerAction={
                section.id === 'passages' || section.id === 'meaning'
                  ? passageFilterAction
                  : undefined
              }
            />
          )}
        />
      )
    }

    return null
  }

  const queryInput = (
    <SearchQueryInput
      inputRef={searchInputRef}
      query={searchValue}
      initialDraft={initialDraft}
      draftKey={draftKey}
      onSaveDraft={onSaveDraft}
      onSubmit={updateSearchValue}
    />
  )
  const filtersTrigger = (
    <SearchFiltersTrigger
      initialScreen="sources"
      activeCount={sourceFilterCount}
      passages={passageFilterProps}
      sources={sourceFilterProps}
    >
      <FilterHeaderButton
        activeFilterCount={sourceFilterCount}
        onPress={() => sourceFiltersRef.current?.present()}
      />
    </SearchFiltersTrigger>
  )

  return (
    <Box className="overflow-hidden border-continuous flex-[1]">
      <Box
        testID="workspace-page-header"
        className="border-separator"
        style={{
          borderBottomWidth: StyleSheet.hairlineWidth,
          paddingLeft: isWindowHeader ? 0 : headerRowPadding.paddingLeft,
        }}
        dataSet={windowDragRegion(workspaceHeaderInset)}
      >
        {isWindowHeader && (
          <WindowHeaderRow universe="search" actions={filtersTrigger} hasTabMenu>
            <Box className="flex-1 pt-[2px]">{queryInput}</Box>
          </WindowHeaderRow>
        )}
        <PageContent>
          {!isWindowHeader && (
            <HStack
              className="items-center gap-[4px] pl-[20px] pt-[6px] pb-[4px]"
              // Only the field row sits beside the status bar; the facet chips run under it.
              style={{ paddingRight: headerRowPadding.paddingRight }}
            >
              <Box className="flex-1 pt-[5px]">{queryInput}</Box>
              {filtersTrigger}
            </HStack>
          )}
          {shouldShowFacets ? (
            <SearchFacetBar
              facets={searchFacets}
              selectedFacet={effectiveSelectedFacet}
              onSelect={setSelectedFacet}
            />
          ) : null}
        </PageContent>
      </Box>

      <SearchSourceFiltersSheet ref={sourceFiltersRef} {...sourceFilterProps} />

      <PassageSearchFiltersSheet ref={passageFiltersRef} {...passageFilterProps} />

      {rateLimitNotice && (
        <PageContent className="px-[20px] pt-[12px]">
          <Box className="overflow-hidden border-continuous px-[14px] py-[10px] rounded-[12px] bg-light-grey">
            <Text accessibilityLiveRegion="polite" className="text-grey text-[13px]">
              {t(rateLimitNotice.retrying ? 'search.rateLimitedRetrying' : 'search.rateLimited', {
                seconds: rateLimitNotice.seconds,
              })}
            </Text>
          </Box>
        </PageContent>
      )}
      {isShowingPreviousResults && currentSearchModel.isLoading ? <SearchSpinner /> : null}
      {renderContent()}
      {browseAlphabet ? (
        <Box
          className="overflow-hidden border-continuous absolute left-[0px] right-[0px] bg-reverse"
          style={{ bottom: keyboardFooterBottom, paddingBottom: bottomInset }}
        >
          {browseAlphabet}
        </Box>
      ) : null}
    </Box>
  )
}

const SearchNoResultsState = ({ query }: { query: string }) => {
  const stylingTheme = useStylingTheme()

  const { t } = useTranslation()
  const theme = useTheme()

  return (
    <PageContent className="px-[20px] py-[60px] flex-[1] items-center justify-center">
      <Box className="overflow-hidden border-continuous mb-[18px]">
        <Image
          source={require('~assets/images/empty-state-icons/search.svg')}
          style={{ width: 80, height: 80, opacity: 0.6 }}
          tintColor={theme.colors.tertiary}
          contentFit="contain"
        />
      </Box>
      <Text className="text-[18px] text-center mb-[8px]" style={titleFontStyle(stylingTheme)}>
        {t('Aucun résultat')}
      </Text>
      <Text className="text-tertiary text-center">
        {t('Aucun résultat trouvé pour "{{query}}"', { query })}
      </Text>
    </PageContent>
  )
}

const ReferenceSearchResultRow = ({
  item,
  onOpen,
}: {
  item: SearchEntityResult
  onOpen: () => void
}) => {
  const pushRouteOnce = usePushRouteOnce()
  const version = useDefaultBibleVersion()
  const segment = item.referenceSegment!

  const verseCount = segment.endVerse - segment.startVerse + 1
  const verseIds = Array.from({ length: verseCount }, (_, i) => ({
    Livre: segment.book,
    Chapitre: segment.chapter,
    Verset: segment.startVerse + i,
  }))
  const verses = useBibleVerses(verseIds)
  const content = verses.map(v => v.Texte).join(' ')

  return (
    <SharedSearchEntityResultRow
      item={{ ...item, chip: version }}
      onPress={() => {
        onOpen()
        pushRouteOnce({
          pathname: '/bible-view',
          params: getBibleViewParamsForReferenceSegment(segment),
        })
      }}
      description={
        content ? (
          <Paragraph small numberOfLines={5}>
            {removeBreakLines(content)}
            {segment.isWholeChapter ? '...' : ''}
          </Paragraph>
        ) : undefined
      }
      actions={<PassageActionButtons item={item} />}
    />
  )
}

export default SQLiteSearchScreen
