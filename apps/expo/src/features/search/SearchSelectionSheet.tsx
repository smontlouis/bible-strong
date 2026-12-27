import { getSimpleStrongModuleId } from '@bible-strong/resource-domain/strong-lexicon'
import { getPrimaryStrongLexiconAvailability } from '~features/resources/layeredStrongLexiconAccess'
import PassageBrowser from './PassageBrowser'
import { usePassageFilterChoices } from './usePassageFilterChoices'
import { createSearchExperienceController } from './searchExperience'
import {
  DEFAULT_BIBLE_VERSION_FILTER,
  resolveSearchVersionFilter,
} from '~state/searchVersionFilter'
import PassageSearchFiltersSheet from './PassageSearchFiltersSheet'
import SearchFiltersTrigger from './SearchFiltersTrigger'
import { getSelectableReferenceItems } from './passageSelection'
import { toast } from '~helpers/toast'
import type { SearchSortOrder } from '~features/resources/bibleSearchAccess'
import { usePassageSearch } from './usePassageSearch'
import { getSearchRateLimitNotice } from './searchRateLimit'
import SearchSourceFiltersSheet from './SearchSourceFiltersSheet'
import { FilterHeaderButtonContent } from '~common/FilterHeaderButton'
import HeaderAction from '~common/ContextualPanel/HeaderAction'
import { useCatalogSearch } from './discovery/useCatalogSearch'
import {
  catalogScopes,
  entityScopes,
  trailingCatalogScopes,
  type CatalogScope,
} from './discovery/catalogScopes'
import {
  findBookIntroductions,
  getBookIntroductionSearchItem,
} from '~features/bookIntroduction/bookIntroductionSearch'
import { useBookIntroductionsAvailable } from '~features/bookIntroduction/useBookIntroductionsAvailable'
import { SheetHeader, type SheetRef } from '~common/sheet'
import Sheet from '~common/ContextualPanel/ContextualSheet'
import InlineSheetContent from '~common/ContextualPanel/InlineSheetContent'
import HeaderContent from '~common/ContextualPanel/HeaderContent'
import { useTheme } from '~themes/ThemeProvider'
import { useInfiniteQuery } from '@tanstack/react-query'
import { staticResourceQueryOptions } from '~helpers/queryOptions'
import { useAtomValue } from 'jotai/react'
import {
  Fragment,
  type PropsWithChildren,
  type ReactNode,
  Ref,
  useDeferredValue,
  useState,
  useRef,
} from 'react'
import { ActivityIndicator, FlatList, Platform } from 'react-native'
import { TextInput } from '~common/ui/InterfaceTextInput'
import { useSelector } from 'react-redux'
import { useTranslation } from 'react-i18next'
import AlphabetList from '~common/AlphabetList'
import SheetSearchInput from '~common/SheetSearchInput'
import Empty from '~common/Empty'
import Box, { VStack, TouchableBox } from '~common/ui/Box'
import Text from '~common/ui/Text'
import useBibleVerses from '~features/resources/useBibleVerses'
import useDebounce from '~helpers/useDebounce'
import type { DictionarySummary } from '~features/resources/dictionaryAccess'
import type { NaveTopicSummary } from '~features/resources/naveAccess'
import { useResourceAccess } from '~features/resources/resourceAccess'
import SharedSearchEntityResultRow from '~features/search/shared/SearchEntityResultRow'
import {
  relationSearchItemFilterOrder,
  searchItemFilterOrder,
} from '~features/search/shared/SearchItemFilterBar'
import SearchSectionBlock, {
  SEARCH_SECTION_LOAD_MORE_COUNT,
  SEARCH_SECTION_PREVIEW_LIMIT,
  type SearchResultSection,
} from '~features/search/shared/SearchSectionBlock'
import { searchRelationTargetsWithMatches } from '~features/search/shared/searchFuzzy'
import { getStrongSearchItems, getPassageSearchItems } from '~features/search/shared/searchItems'
import type { SearchEntityResult } from '~features/search/shared/searchResultTypes'
import { removeBreakLines } from '~helpers/utils'
import { RootState } from '~redux/modules/reducer'
import type {
  SearchSection,
  SearchCanon,
  SearchItemFilters,
  SearchItemType,
} from '~state/searchFilters'
import { getEndpointFallbackLabel, type RelationEndpoint } from '~features/studyRelations/domain'
import { createDictionaryEndpoint, createNaveEndpoint } from '~features/studyRelations/endpoints'
import {
  getSortedLinkTargetItems,
  getSortedNoteTargetItems,
  getSortedStudyTargetItems,
  getSortedAnnotationTargetItems,
  searchReferenceAndStrongTargets,
  type RelationTargetResult,
} from '~features/studyRelations/targetSearch'
import type { StrongLexiconSearchResult } from '~features/resources/strongLexiconAccess'
import { searchItemFilterConfig } from './shared/searchItemFilterConfig'
import { resourcesLanguageAtom } from '~state/resourcesLanguage'
import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import { ResourceAccessError } from '~features/resources/resourceAccessError'
import { resourceFailureFromAccessError } from '~features/resources/resourceFailure'
import { createOfflineCopyDownloadItem } from '~helpers/downloadItemFactory'
import type { OfflineCopyIdentity } from '~helpers/offlineCopyId'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import type { VersionCode } from '~state/tabs'

type BrowseMode = 'note' | 'link' | 'study' | 'strong' | 'nave' | 'dictionary'
type NaveRow = NaveTopicSummary
type DictionaryRow = DictionarySummary
type MatchedRelationTargetResult = RelationTargetResult
type RelationTargetSectionId =
  | CatalogScope
  | 'passages'
  | 'meaning'
  | 'annotations'
  | 'notes'
  | 'links'
  | 'studies'
  | 'strong'
  | 'dictionary'
  | 'nave'
type RelationTargetSection = SearchResultSection<RelationTargetSectionId>
type RelationResourceFailure = {
  identity: OfflineCopyIdentity
  title: string
  error: unknown
  retry: () => Promise<unknown>
}

export type SearchSelectionSheetProps = {
  browsePassages?: boolean
  requirePassageVerse?: boolean
  inline?: boolean
  active?: boolean
  ref?: Ref<SheetRef | null>
  title?: string
  sourceEndpoint?: RelationEndpoint | null
  allowedTypes?: RelationEndpoint['type'][]
  allowedSources?: SearchItemType[]
  initialSource?: SearchItemType
  onDismiss?: () => void
  onSelectItem: (item: SearchEntityResult, version: VersionCode) => void | Promise<void>
  searchAccessory?: ReactNode
  /** Rows at the top of the scrolling results, such as the pages of the searched tool. */
  resultsHeader?: ReactNode
}

const browseModeLabelKeys: Record<BrowseMode, string> = {
  note: 'Notes',
  link: 'Liens',
  study: 'Études',
  strong: 'Strong',
  nave: 'Nave',
  dictionary: 'Dictionnaire',
}

const relationTypeToSearchItemType: Record<RelationEndpoint['type'], SearchItemType> = {
  verse: 'passages',
  note: 'notes',
  externalLink: 'links',
  annotation: 'passages',
  study: 'studies',
  strong: 'strong',
  nave: 'nave',
  dictionary: 'dictionary',
  word: 'dictionary',
}

const searchItemTypeToBrowseMode: Record<SearchItemType, BrowseMode | null> = {
  commentary: null,
  plan: null,
  timeline: null,
  person: null,
  place: null,
  video: null,
  passages: null,
  meaning: null,
  notes: 'note',
  links: 'link',
  studies: 'study',
  strong: 'strong',
  dictionary: 'dictionary',
  nave: 'nave',
}

const getAllowedSearchItemTypes = (allowedTypes?: RelationEndpoint['type'][]): SearchItemType[] => {
  if (!allowedTypes) return relationSearchItemFilterOrder

  const allowedSet = new Set(allowedTypes.map(type => relationTypeToSearchItemType[type]))
  return searchItemFilterOrder.filter(type => allowedSet.has(type))
}

const getSearchItemFiltersForTypes = (enabledTypes: SearchItemType[]) => {
  const enabledSet = new Set(enabledTypes)
  return searchItemFilterOrder.reduce(
    (filters, type) => ({
      ...filters,
      [type]: enabledSet.has(type),
    }),
    {} as SearchItemFilters
  )
}

const getNaveTargetResult = (nave: NaveRow): RelationTargetResult => ({
  id: `nave:${nave.normalizedName}`,
  type: 'nave',
  iconType: 'nave',
  title: nave.name,
  subtitle: 'Nave',
  endpoint: createNaveEndpoint({ nameLower: nave.normalizedName, labelFallback: nave.name }),
})

/** `subtitle` is the resource's name in the app's language. */
const getDictionaryTargetResult = (
  dictionary: DictionaryRow,
  subtitle: string
): RelationTargetResult => ({
  id: getDictionaryTargetKey(dictionary),
  type: 'dictionary',
  iconType: 'dictionary',
  title: dictionary.word,
  subtitle,
  endpoint: createDictionaryEndpoint({ word: dictionary.word, labelFallback: dictionary.word }),
})

const getDictionaryTargetKey = (dictionary: DictionaryRow, index?: number) =>
  [
    'dictionary',
    dictionary.id ?? dictionary.normalizedWord ?? dictionary.word,
    dictionary.word,
    index,
  ]
    .filter(value => value !== undefined && value !== null && value !== '')
    .join(':')

const getSourceEndpointSubtitle = (
  endpoint: RelationEndpoint | null,
  t: (key: string) => string
) => {
  if (!endpoint) return undefined

  switch (endpoint.type) {
    case 'verse':
      return getEndpointFallbackLabel(endpoint)
    case 'note':
      return t('Note')
    case 'study':
      return t('Étude')
    case 'strong':
      return endpoint.originalWord || endpoint.labelFallback || getEndpointFallbackLabel(endpoint)
    case 'nave':
      return endpoint.labelFallback || getEndpointFallbackLabel(endpoint)
    case 'dictionary':
    case 'externalLink':
    case 'annotation':
    case 'word':
      return endpoint.labelFallback || getEndpointFallbackLabel(endpoint)
  }
}

const searchWithMatches = (
  targets: RelationTargetResult[],
  keyword: string
): MatchedRelationTargetResult[] =>
  searchRelationTargetsWithMatches(targets, keyword).filter(
    (item): item is MatchedRelationTargetResult => Boolean(item.endpoint)
  )

const getVerseIds = (endpoint: RelationEndpoint) =>
  endpoint.type === 'verse'
    ? endpoint.verseKeys.map(key => {
        const [Livre, Chapitre, Verset] = key.split('-')
        return { Livre, Chapitre, Verset }
      })
    : []

const VerseTargetDescription = ({
  endpoint,
}: {
  endpoint: Extract<RelationEndpoint, { type: 'verse' }>
}) => {
  const verses = useBibleVerses(getVerseIds(endpoint), endpoint.version)
  const description = verses.map(verse => verse.Texte).join(' ')

  if (!description) return null

  return (
    <Text className="text-[13px] text-tertiary" numberOfLines={1}>
      {removeBreakLines(description)}
    </Text>
  )
}

const RelationTargetRow = ({
  item,
  onPress,
}: {
  item: MatchedRelationTargetResult
  onPress: () => void
}) => (
  <SharedSearchEntityResultRow
    item={item}
    onPress={onPress}
    showArrow
    description={
      item.endpoint.type === 'verse' ? (
        <VerseTargetDescription endpoint={item.endpoint} />
      ) : undefined
    }
    descriptionColor="tertiary"
  />
)

const LoadingIndicator = () => {
  const theme = useTheme()
  return (
    <Box className="overflow-hidden border-continuous flex-[1] min-h-[180px] justify-center items-center">
      <ActivityIndicator color={theme.colors.grey} />
    </Box>
  )
}

const WebSearchResultsContainer = ({ children }: PropsWithChildren) => (
  <VStack className="h-[360px]">{children}</VStack>
)
const SearchResultsContainer = Platform.OS === 'web' ? WebSearchResultsContainer : Fragment

const SearchSelectionSheet = ({
  ref,
  active = true,
  title,
  sourceEndpoint = null,
  onSelectItem,
  onDismiss,
  allowedSources,
  initialSource,
  allowedTypes,
  inline = false,
  browsePassages = false,
  requirePassageVerse = false,
  searchAccessory,
  resultsHeader,
}: SearchSelectionSheetProps) => {
  const { t } = useTranslation()
  const filtersRef = useRef<SheetRef>(null)
  const passageFiltersRef = useRef<SheetRef>(null)
  const selectingRef = useRef(false)
  const searchInputRef = useRef<TextInput>(null)
  const resultsListRef = useRef<FlatList<RelationTargetSection>>(null)
  const resources = useResourceAccess()
  const defaultBibleVersion = useDefaultBibleVersion()
  const bookIntroductionsAvailable = useBookIntroductionsAvailable()
  const resourcesLanguage = useAtomValue(resourcesLanguageAtom)
  const enabledItemTypes = allowedSources ?? getAllowedSearchItemTypes(allowedTypes)
  const allowedTypesKey = `${enabledItemTypes.join('|')}:${initialSource ?? ''}`
  const initialFilters = () =>
    getSearchItemFiltersForTypes(
      initialSource && enabledItemTypes.includes(initialSource) ? [initialSource] : enabledItemTypes
    )
  const [searchValue, setSearchValue] = useState('')
  const [itemFilters, setItemFilters] = useState<SearchItemFilters>(initialFilters)
  const [previousAllowedTypesKey, setPreviousAllowedTypesKey] = useState(allowedTypesKey)
  if (previousAllowedTypesKey !== allowedTypesKey) {
    setPreviousAllowedTypesKey(allowedTypesKey)
    setItemFilters(initialFilters())
    setSearchValue('')
  }
  const [strongLetter, setStrongLetter] = useState('a')
  const [naveLetter, setNaveLetter] = useState('a')
  const [dictionaryLetter, setDictionaryLetter] = useState('a')
  const [passageSection, setPassageSection] = useState<SearchSection>('')
  const [passageCanon, setPassageCanon] = useState<SearchCanon>('')
  const [passageBook, setPassageBook] = useState(0)
  const [passageSortOrder, setPassageSortOrder] = useState<SearchSortOrder>('relevance')
  const [selectedVersion, setSelectedVersion] = useState(DEFAULT_BIBLE_VERSION_FILTER)
  const passageVersion = resolveSearchVersionFilter(selectedVersion, defaultBibleVersion)
  const { searchableVersions, ...passageChoices } = usePassageFilterChoices(
    passageCanon,
    passageVersion
  )
  const searchExperience = createSearchExperienceController(
    {
      readFilters: () => ({
        section: passageSection,
        canon: passageCanon,
        book: passageBook,
        selectedVersion,
        sortOrder: passageSortOrder,
        itemFilters,
      }),
      searchableVersions: () => searchableVersions,
      defaultBibleVersion: () => defaultBibleVersion,
      writeSection: setPassageSection,
      writeCanon: setPassageCanon,
      writeBook: setPassageBook,
      writeSelectedVersion: setSelectedVersion,
      writeSortOrder: setPassageSortOrder,
      writeItemFilters: setItemFilters,
      persist: () => {},
    },
    enabledItemTypes,
    getSearchItemFiltersForTypes(enabledItemTypes)
  )
  const [visibleCounts, setVisibleCounts] = useState<
    Partial<Record<RelationTargetSectionId, number>>
  >({})
  const debouncedStrongSearchValue = useDebounce(searchValue, 300)
  const debouncedResourceSearchValue = useDebounce(searchValue, 300)
  const deferredSearchValue = useDeferredValue(searchValue)
  const deferredStrongSearchValue = useDeferredValue(debouncedStrongSearchValue)
  const deferredResourceSearchValue = useDeferredValue(debouncedResourceSearchValue)
  const activeItemTypes = searchItemFilterOrder.filter(
    type => enabledItemTypes.includes(type) && itemFilters[type]
  )
  const browseMode =
    activeItemTypes.length === 1 ? searchItemTypeToBrowseMode[activeItemTypes[0]] : null
  const deferredBrowseMode = useDeferredValue(browseMode)
  const immediateSearchHasValue = Boolean(searchValue.trim())
  const deferredSearchHasValue = Boolean(deferredSearchValue.trim())
  const isStrongPending =
    browseMode === 'strong' &&
    immediateSearchHasValue &&
    debouncedStrongSearchValue !== deferredStrongSearchValue
  const isLocalSearchPending =
    browseMode !== 'strong' && immediateSearchHasValue && searchValue !== deferredSearchValue
  const isNavePending =
    browseMode === 'nave' &&
    immediateSearchHasValue &&
    debouncedResourceSearchValue !== deferredResourceSearchValue
  const isDictionaryPending =
    browseMode === 'dictionary' &&
    immediateSearchHasValue &&
    debouncedResourceSearchValue !== deferredResourceSearchValue

  const notes = useSelector((state: RootState) => state.user.bible.notes)
  const links = useSelector((state: RootState) => state.user.bible.links)
  const studies = useSelector((state: RootState) => state.user.bible.studies)
  const wordAnnotations = useSelector((state: RootState) => state.user.bible.wordAnnotations)
  const shouldBuildNoteTargets =
    active &&
    itemFilters.notes &&
    (deferredBrowseMode === 'note' || (!deferredBrowseMode && deferredSearchHasValue))
  const shouldBuildStudyTargets =
    active &&
    itemFilters.studies &&
    (deferredBrowseMode === 'study' || (!deferredBrowseMode && deferredSearchHasValue))
  const shouldBuildLinkTargets =
    active &&
    itemFilters.links &&
    (deferredBrowseMode === 'link' || (!deferredBrowseMode && deferredSearchHasValue))
  const noteTargets = shouldBuildNoteTargets ? getSortedNoteTargetItems(notes) : []
  const studyTargets = shouldBuildStudyTargets ? getSortedStudyTargetItems(studies) : []
  const linkTargets = shouldBuildLinkTargets ? getSortedLinkTargetItems(links) : []
  const shouldBuildAnnotationTargets =
    active &&
    itemFilters.passages &&
    (!allowedTypes || allowedTypes.includes('annotation')) &&
    !deferredBrowseMode &&
    deferredSearchHasValue
  const annotationTargets = shouldBuildAnnotationTargets
    ? getSortedAnnotationTargetItems(wordAnnotations)
    : []
  const fuzzyNoteTargets = searchWithMatches(noteTargets, deferredSearchValue)
  const fuzzyLinkTargets = searchWithMatches(linkTargets, deferredSearchValue)
  const fuzzyStudyTargets = searchWithMatches(studyTargets, deferredSearchValue)
  const fuzzyAnnotationTargets = searchWithMatches(annotationTargets, deferredSearchValue)
  const isAllowed = (type: RelationEndpoint['type']) => {
    if (!active || (allowedTypes && !allowedTypes.includes(type))) return false
    const itemType = relationTypeToSearchItemType[type]
    return enabledItemTypes.includes(itemType) && itemFilters[itemType]
  }

  const passageSearch = usePassageSearch({
    searchValue: debouncedResourceSearchValue,
    version: passageVersion,
    searchLanguage: resourcesLanguage.NAVE,
    enabled: Boolean(isAllowed('verse')),
    section: passageSection,
    canon: passageCanon,
    book: passageBook,
    sortOrder: passageSortOrder,
  })
  const passageSearchNotice = getSearchRateLimitNotice([
    ...(passageSearch.shouldSearchPassages ? [passageSearch.passageQuery] : []),
    ...(passageSearch.canSearchSemantic ? [passageSearch.semanticPassageQuery] : []),
  ])

  const shouldLoadStrongTargets =
    isAllowed('strong') &&
    (deferredBrowseMode === 'strong' || (!deferredBrowseMode && deferredSearchHasValue))

  const strongQuery = useInfiniteQuery({
    queryKey: [
      'relation-strong-targets',
      resourcesLanguage.STRONG,
      deferredStrongSearchValue,
      strongLetter,
    ],
    queryFn: async ({ pageParam }) => {
      const availability = await getPrimaryStrongLexiconAvailability(
        resources.strongLexicon,
        resourcesLanguage.STRONG
      )
      if (availability.status !== 'available') {
        throw new ResourceAccessError(
          availability.status === 'corrupt' ? 'INVALID_OFFLINE_COPY' : 'UNKNOWN',
          (await resources.strongLexicon.getModuleRecoveryActions?.(
            getSimpleStrongModuleId(resourcesLanguage.STRONG)
          )) ?? ['acquire-offline-copy']
        )
      }
      return resources.strongLexicon.listEntries({
        language: resourcesLanguage.STRONG,
        limit: 20,
        ...(pageParam ? { cursor: pageParam } : {}),
        ...(deferredStrongSearchValue.trim()
          ? { search: deferredStrongSearchValue }
          : { prefix: strongLetter }),
      })
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: page => page.nextCursor,
    enabled: shouldLoadStrongTargets,
    ...staticResourceQueryOptions,
  })
  const strongResults: StrongLexiconSearchResult[] = shouldLoadStrongTargets
    ? (strongQuery.data?.pages.flatMap(page => page.entries) ?? [])
    : []

  const shouldLoadNaveTargets =
    isAllowed('nave') &&
    (deferredBrowseMode === 'nave' || (!deferredBrowseMode && deferredSearchHasValue))
  const shouldLoadDictionaryTargets =
    isAllowed('dictionary') &&
    (deferredBrowseMode === 'dictionary' || (!deferredBrowseMode && deferredSearchHasValue))

  const naveQuery = useInfiniteQuery({
    queryKey: [
      'relation-nave-targets',
      resourcesLanguage.NAVE,
      deferredResourceSearchValue,
      naveLetter,
    ],
    queryFn: async ({ pageParam }) => {
      const availability = await resources.nave.getAvailability?.(resourcesLanguage.NAVE)
      if (availability?.status === 'unavailable') {
        throw new ResourceAccessError(
          availability.reason === 'invalid-offline-copy' ? 'INVALID_OFFLINE_COPY' : 'UNKNOWN',
          availability.recoveries
        )
      }
      return deferredResourceSearchValue.trim()
        ? resources.nave.searchPage(
            deferredResourceSearchValue,
            { limit: 20, ...(pageParam ? { cursor: pageParam } : {}) },
            resourcesLanguage.NAVE
          )
        : resources.nave.listByLetterPage(
            naveLetter,
            { limit: 20, ...(pageParam ? { cursor: pageParam } : {}) },
            resourcesLanguage.NAVE
          )
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: page => page.nextCursor,
    enabled: shouldLoadNaveTargets,
    ...staticResourceQueryOptions,
  })
  const naveResults: NaveRow[] =
    shouldLoadNaveTargets && naveQuery.data ? naveQuery.data.pages.flatMap(page => page.topics) : []
  const dictionaryQuery = useInfiniteQuery({
    queryKey: [
      'relation-dictionary-targets',
      resourcesLanguage.DICTIONNAIRE,
      deferredResourceSearchValue,
      dictionaryLetter,
    ],
    queryFn: async ({ pageParam }) => {
      const availability = await resources.dictionary.getAvailability?.(
        resourcesLanguage.DICTIONNAIRE
      )
      if (availability?.status === 'unavailable') {
        throw new ResourceAccessError(
          availability.reason === 'invalid-offline-copy' ? 'INVALID_OFFLINE_COPY' : 'UNKNOWN',
          availability.recoveries
        )
      }
      return deferredResourceSearchValue.trim()
        ? resources.dictionary.searchPage(
            deferredResourceSearchValue,
            { limit: 20, ...(pageParam ? { cursor: pageParam } : {}) },
            resourcesLanguage.DICTIONNAIRE
          )
        : resources.dictionary.listByLetterPage(
            dictionaryLetter,
            { limit: 20, ...(pageParam ? { cursor: pageParam } : {}) },
            resourcesLanguage.DICTIONNAIRE
          )
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: page => page.nextCursor,
    enabled: shouldLoadDictionaryTargets,
    ...staticResourceQueryOptions,
  })
  const dictionaryResults: DictionaryRow[] =
    shouldLoadDictionaryTargets && dictionaryQuery.data
      ? dictionaryQuery.data.pages.flatMap(page => page.entries)
      : []

  const handleSearch = (value: string) => {
    setSearchValue(value)
  }

  const toggleItemFilter = (type: SearchItemType) => {
    searchExperience.toggleItemFilter(type)
    setVisibleCounts({})
  }

  const increaseVisibleCount = (sectionId: RelationTargetSectionId) => {
    setVisibleCounts(prev => ({
      ...prev,
      [sectionId]:
        (prev[sectionId] || SEARCH_SECTION_PREVIEW_LIMIT) + SEARCH_SECTION_LOAD_MORE_COUNT,
    }))
  }

  const resetPicker = () => {
    searchExperience.resetPassageFilters()
    handleSearch('')
    setItemFilters(getSearchItemFiltersForTypes(enabledItemTypes))
    setVisibleCounts({})
  }

  const selectTarget = async (target: SearchEntityResult) => {
    if (!enabledItemTypes.includes(target.type) || !itemFilters[target.type]) return
    if (selectingRef.current) return
    selectingRef.current = true
    try {
      await onSelectItem(target, passageVersion)
      resetPicker()
    } catch {
      toast(t('search.error.searchFailed'))
    }
    selectingRef.current = false
  }

  const immediateReferenceResults = searchReferenceAndStrongTargets(searchValue, passageVersion)
  // In the command palette, a book named alone also offers its introduction (ADR-0121).
  const bookIntroductionItems =
    browsePassages && !requirePassageVerse && bookIntroductionsAvailable && isAllowed('verse')
      ? findBookIntroductions(searchValue, t).map(book =>
          getBookIntroductionSearchItem(book, passageVersion, t)
        )
      : []
  const referenceItems = isAllowed('verse')
    ? [
        ...bookIntroductionItems,
        ...getSelectableReferenceItems(searchValue, {
          version: passageVersion,
          allowWholeChapter: browsePassages && !requirePassageVerse,
        }),
      ]
    : []
  const passageItems = [...referenceItems, ...getPassageSearchItems(passageSearch.passages)]
  const meaningItems = getPassageSearchItems(passageSearch.meaningPassages, { idPrefix: 'meaning' })
  const noteItems = itemFilters.notes ? fuzzyNoteTargets : []
  const linkItems = itemFilters.links ? fuzzyLinkTargets : []
  const studyItems = itemFilters.studies ? fuzzyStudyTargets : []
  const annotationItems = itemFilters.passages ? fuzzyAnnotationTargets : []
  const directStrongItems = immediateReferenceResults.filter(
    result => result.endpoint.type === 'strong' && isAllowed('strong')
  )
  const strongItems = itemFilters.strong
    ? [
        ...directStrongItems,
        ...(deferredSearchHasValue || deferredBrowseMode === 'strong'
          ? getStrongSearchItems(strongResults, t)
          : []),
      ]
    : []
  const dictionaryItems = itemFilters.dictionary
    ? dictionaryResults.map((dictionary, index) => ({
        ...getDictionaryTargetResult(dictionary, t('Dictionnaire')),
        id: getDictionaryTargetKey(dictionary, index),
      }))
    : []
  const naveItems = itemFilters.nave ? naveResults.map(getNaveTargetResult) : []
  const catalogSources = catalogScopes.filter(
    type => enabledItemTypes.includes(type) && itemFilters[type]
  )
  const catalog = useCatalogSearch(
    deferredSearchValue,
    undefined,
    active && catalogSources.length > 0,
    catalogSources
  )
  // A person or place list that cannot be read never hides what the other sources found.
  const catalogFailed = catalog.errors.some(
    type => catalogSources.length === 1 || (type !== 'person' && type !== 'place')
  )
  const getCatalogSections = (types: readonly CatalogScope[]): RelationTargetSection[] =>
    types.flatMap(type => {
      const items = catalog.items
        .filter(item => item.type === type)
        .map(item => ({
          id: item.id,
          title: item.title,
          subtitle: item.subtitle,
          type: item.type,
          iconType: item.type,
          catalogResult: item,
        }))
      return items.length
        ? [
            {
              id: type,
              title: t(searchItemFilterConfig[type].labelKey),
              count: items.length,
              items,
            },
          ]
        : []
    })
  const enabledEntityScopes = entityScopes.filter(type => catalogSources.includes(type))
  // A whole name leads the results, unless it also names a book of the Bible (« Josué »).
  const leadingEntityScopes = referenceItems.length
    ? []
    : enabledEntityScopes.filter(type =>
        catalog.items.some(item => item.type === type && item.match === 'exact')
      )
  const searchSections: RelationTargetSection[] = [
    ...getCatalogSections(leadingEntityScopes),
    ...(passageItems.length
      ? [
          {
            id: 'passages' as const,
            title: t('Passages'),
            count: Math.max(
              passageItems.length,
              referenceItems.length + passageSearch.passageCount
            ),
            items: passageItems,
          },
        ]
      : []),
    ...getCatalogSections(enabledEntityScopes.filter(type => !leadingEntityScopes.includes(type))),
    ...(meaningItems.length
      ? [
          {
            id: 'meaning' as const,
            title: t('Par le sens'),
            count: Math.max(meaningItems.length, passageSearch.meaningCount),
            items: meaningItems,
          },
        ]
      : []),
    ...(annotationItems.length
      ? [
          {
            id: 'annotations' as const,
            title: t('Annotations'),
            count: annotationItems.length,
            items: annotationItems,
          },
        ]
      : []),
    ...(noteItems.length
      ? [{ id: 'notes' as const, title: t('Notes'), count: noteItems.length, items: noteItems }]
      : []),
    ...(linkItems.length
      ? [{ id: 'links' as const, title: t('Liens'), count: linkItems.length, items: linkItems }]
      : []),
    ...(studyItems.length
      ? [
          {
            id: 'studies' as const,
            title: t('Études'),
            count: studyItems.length,
            items: studyItems,
          },
        ]
      : []),
    ...(strongItems.length
      ? [
          {
            id: 'strong' as const,
            title: t('Strong'),
            count: strongItems.length,
            items: strongItems,
          },
        ]
      : []),
    ...(dictionaryItems.length
      ? [
          {
            id: 'dictionary' as const,
            title: t('Dictionnaire'),
            count: dictionaryItems.length,
            items: dictionaryItems,
          },
        ]
      : []),
    ...(naveItems.length
      ? [{ id: 'nave' as const, title: t('Nave'), count: naveItems.length, items: naveItems }]
      : []),
    // Commentaries, plans, the timeline and the videos come last, as in the search results.
    ...getCatalogSections(trailingCatalogScopes.filter(type => catalogSources.includes(type))),
  ]
  const isListLoading =
    passageSearch.isSearching ||
    passageSearch.isSemanticSearching ||
    catalog.loading.length > 0 ||
    isLocalSearchPending ||
    isStrongPending ||
    isNavePending ||
    isDictionaryPending ||
    (shouldLoadStrongTargets && strongQuery.isFetching) ||
    (shouldLoadNaveTargets && naveQuery.isFetching) ||
    (shouldLoadDictionaryTargets && dictionaryQuery.isFetching)

  const resourceFailures: (RelationResourceFailure | undefined)[] = [
    shouldLoadStrongTargets && strongQuery.isError
      ? {
          identity: {
            kind: 'strong-lexicon-module',
            moduleId: getSimpleStrongModuleId(resourcesLanguage.STRONG),
          } as const,
          title: t('resource.strong.temporarilyUnavailable'),
          error: strongQuery.error,
          retry: strongQuery.refetch,
        }
      : undefined,
    shouldLoadNaveTargets && naveQuery.isError
      ? {
          identity: {
            kind: 'database',
            databaseId: 'NAVE',
            language: resourcesLanguage.NAVE,
          } as const,
          title: t('resource.nave.temporarilyUnavailable'),
          error: naveQuery.error,
          retry: naveQuery.refetch,
        }
      : undefined,
    shouldLoadDictionaryTargets && dictionaryQuery.isError
      ? {
          identity: {
            kind: 'database',
            databaseId: 'DICTIONNAIRE',
            language: resourcesLanguage.DICTIONNAIRE,
          } as const,
          title: t('resource.dictionary.temporarilyUnavailable'),
          error: dictionaryQuery.error,
          retry: dictionaryQuery.refetch,
        }
      : undefined,
  ]
  const resourceFailure = resourceFailures.find(
    (failure): failure is RelationResourceFailure => failure !== undefined
  )

  const placeholder = browseMode
    ? {
        note: t('Rechercher dans les notes'),
        link: t('Rechercher dans les liens'),
        study: t('Rechercher dans les études'),
        strong: t('Rechercher un code Strong'),
        nave: t('Rechercher dans Nave'),
        dictionary: t('Rechercher dans le dictionnaire'),
      }[browseMode]
    : enabledItemTypes.length === 1
      ? enabledItemTypes[0] === 'passages'
        ? t('commandPalette.passagePlaceholder')
        : t('commandPalette.scopedPlaceholder', {
            scope: t(searchItemFilterConfig[enabledItemTypes[0]].labelKey),
          })
      : t('Passage, Strong, note, lien, étude...')

  const modalTitle: string =
    title || (browseMode ? t(browseModeLabelKeys[browseMode]) : t('Rechercher'))
  const modalSubtitle = getSourceEndpointSubtitle(sourceEndpoint, t)

  const renderTargetSearchItem = (item: SearchEntityResult) => {
    const endpoint = item.endpoint
    if (item.catalogResult)
      return (
        <SharedSearchEntityResultRow
          item={item}
          onPress={() => void selectTarget(item)}
          showArrow
        />
      )
    if (item.type === 'passages' && (item.passage || endpoint?.type === 'verse')) {
      return (
        <SharedSearchEntityResultRow
          key={item.id}
          item={item}
          onPress={() => void selectTarget(item)}
          showArrow
        />
      )
    }
    if (!endpoint) return null

    return (
      <RelationTargetRow
        key={item.id}
        item={item as RelationTargetResult}
        onPress={() => void selectTarget(item as RelationTargetResult)}
      />
    )
  }

  const emptyMessage = browseMode
    ? t('Aucun élément trouvé dans {{target}}', {
        target: t(browseModeLabelKeys[browseMode]).toLowerCase(),
      })
    : immediateSearchHasValue
      ? t('Aucune cible trouvée')
      : t('Rechercher un passage, un Strong, une note, une étude, Nave ou un mot')

  const emptyIcon = browseMode
    ? {
        note: require('~assets/images/empty-state-icons/note.svg'),
        link: require('~assets/images/empty-state-icons/link.svg'),
        study: require('~assets/images/empty-state-icons/study.svg'),
        strong: require('~assets/images/empty-state-icons/word.svg'),
        nave: require('~assets/images/empty-state-icons/word.svg'),
        dictionary: require('~assets/images/empty-state-icons/word.svg'),
      }[browseMode]
    : require('~assets/images/empty-state-icons/search.svg')

  const renderEmptyState = (message = emptyMessage) => (
    <Box className="overflow-hidden border-continuous flex-[1] min-h-[260px] justify-center px-[20px]">
      <Empty icon={emptyIcon} message={message} />
    </Box>
  )
  const renderLoadingState = () => <LoadingIndicator />

  const passageFilterCount = [
    selectedVersion !== DEFAULT_BIBLE_VERSION_FILTER,
    Boolean(passageSection),
    Boolean(passageCanon),
    passageBook !== 0,
    passageSortOrder !== 'relevance',
  ].filter(Boolean).length
  const passageFilterProps = {
    defaultVersionValue: DEFAULT_BIBLE_VERSION_FILTER,
    section: passageSection,
    canon: passageCanon,
    book: passageBook,
    selectedVersion,
    sortOrder: passageSortOrder,
    ...passageChoices,
    onSectionChange: searchExperience.setSection,
    onCanonChange: searchExperience.selectCanon,
    onBookChange: searchExperience.setBook,
    onVersionChange: searchExperience.selectVersion,
    onSortOrderChange: searchExperience.setSortOrder,
    onReset: searchExperience.resetPassageFilters,
  }
  const sourceFilterProps = {
    itemFilters,
    enabledTypes: enabledItemTypes,
    showPassageFilters: enabledItemTypes.includes('passages'),
    passageFilterCount,
    onToggle: toggleItemFilter,
    onReset: () => {
      searchExperience.resetItemFilters()
      setVisibleCounts({})
    },
    onOpenPassageFilters: () => passageFiltersRef.current?.present(),
  }

  const searchRow = (
    <Box className="overflow-hidden border-continuous flex-row items-start gap-[8px] px-[20px] pt-[8px] pb-[12px]">
      <Box className="overflow-visible border-continuous flex-[1]">
        <SheetSearchInput
          value={searchValue}
          onChangeText={handleSearch}
          onDelete={() => handleSearch('')}
          placeholder={placeholder}
          ref={searchInputRef}
          autoFocus={Platform.OS === 'web'}
        />
      </Box>
      {searchAccessory}
    </Box>
  )

  const allSelected = enabledItemTypes.every(type => itemFilters[type])
  const filterControl = (
    <SearchFiltersTrigger
      initialScreen="sources"
      activeCount={(allSelected ? 0 : activeItemTypes.length) + passageFilterCount}
      passages={passageFilterProps}
      sources={sourceFilterProps}
    >
      <TouchableBox
        accessibilityRole="button"
        accessibilityLabel={t('Filtrer')}
        onPress={() => filtersRef.current?.present()}
      >
        <FilterHeaderButtonContent
          activeFilterCount={(allSelected ? 0 : activeItemTypes.length) + passageFilterCount}
        />
      </TouchableBox>
    </SearchFiltersTrigger>
  )
  const showPassageBrowser =
    active &&
    browsePassages &&
    !searchValue.trim() &&
    activeItemTypes.length === 1 &&
    activeItemTypes[0] === 'passages'
  const Container = inline ? InlineSheetContent : Sheet
  return (
    <>
      <Container
        ref={ref}
        onDismiss={() => {
          resetPicker()
          onDismiss?.()
        }}
        onPresentStart={() => searchInputRef.current?.focus()}
        scrollableRef={resultsListRef}
        panelWidth={500}
        panelHeaderContent={searchRow}
        snapPoints={[0.75]}
        header={
          <SheetHeader title={modalTitle} subTitle={modalSubtitle} rightComponent={filterControl}>
            {searchRow}
          </SheetHeader>
        }
      >
        {Platform.OS === 'web' && (
          <>
            {inline && <HeaderAction>{filterControl}</HeaderAction>}
            {inline && <HeaderContent>{searchRow}</HeaderContent>}
          </>
        )}
        <SearchResultsContainer>
          {!showPassageBrowser && catalogFailed ? (
            <Box className="p-[20px]">
              <Text onPress={catalog.retry}>{t('Réessayer')}</Text>
            </Box>
          ) : !showPassageBrowser && resourceFailure ? (
            <ResourceUnavailableView
              identity={resourceFailure.identity}
              title={resourceFailure.title}
              fileSize={Math.max(
                1,
                Math.round(
                  createOfflineCopyDownloadItem(resourceFailure.identity).estimatedSize / 1_000_000
                )
              )}
              failure={resourceFailureFromAccessError(resourceFailure.error)}
              onRetry={() => void resourceFailure.retry()}
            />
          ) : (
            <FlatList
              ref={resultsListRef}
              keyboardShouldPersistTaps="handled"
              data={showPassageBrowser ? [] : searchSections}
              onEndReachedThreshold={0.4}
              onEndReached={() => {
                if (
                  browseMode === 'strong' &&
                  strongQuery.hasNextPage &&
                  !strongQuery.isFetchingNextPage
                ) {
                  void strongQuery.fetchNextPage()
                }
                if (
                  browseMode === 'dictionary' &&
                  dictionaryQuery.hasNextPage &&
                  !dictionaryQuery.isFetchingNextPage
                ) {
                  void dictionaryQuery.fetchNextPage()
                }
                if (
                  browseMode === 'nave' &&
                  naveQuery.hasNextPage &&
                  !naveQuery.isFetchingNextPage
                ) {
                  void naveQuery.fetchNextPage()
                }
              }}
              renderItem={({ item: section }: { item: RelationTargetSection }) => (
                <SearchSectionBlock
                  section={section}
                  visibleCount={
                    browseMode === section.id &&
                    (section.id === 'strong' ||
                      section.id === 'dictionary' ||
                      section.id === 'nave')
                      ? section.items.length
                      : visibleCounts[section.id] || SEARCH_SECTION_PREVIEW_LIMIT
                  }
                  onLoadMore={() => {
                    const currentVisible = visibleCounts[section.id] || SEARCH_SECTION_PREVIEW_LIMIT
                    increaseVisibleCount(section.id)
                    if (
                      section.id === 'passages' &&
                      currentVisible + SEARCH_SECTION_LOAD_MORE_COUNT >= section.items.length &&
                      passageSearch.passageQuery.hasNextPage &&
                      !passageSearch.passageQuery.isFetchingNextPage
                    )
                      void passageSearch.passageQuery.fetchNextPage()
                    if (
                      section.id === 'meaning' &&
                      currentVisible + SEARCH_SECTION_LOAD_MORE_COUNT >= section.items.length &&
                      passageSearch.canSearchSemantic &&
                      passageSearch.semanticPassageQuery.hasNextPage &&
                      !passageSearch.semanticPassageQuery.isFetchingNextPage
                    )
                      void passageSearch.semanticPassageQuery.fetchNextPage()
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
                  onPressItem={() => undefined}
                  renderItem={renderTargetSearchItem}
                  isLoading={
                    (section.id === 'passages' && passageSearch.isSearching) ||
                    (section.id === 'meaning' && passageSearch.isSemanticSearching) ||
                    (section.id === 'strong' && (strongQuery.isFetching || isStrongPending)) ||
                    (section.id === 'dictionary' &&
                      (dictionaryQuery.isFetching || isDictionaryPending)) ||
                    (section.id === 'nave' && (naveQuery.isFetching || isNavePending))
                  }
                  hasMore={
                    (section.id === 'passages' && passageSearch.passageQuery.hasNextPage) ||
                    (section.id === 'meaning' && passageSearch.semanticPassageQuery.hasNextPage) ||
                    (section.id === 'strong' && strongQuery.hasNextPage) ||
                    (section.id === 'dictionary' && dictionaryQuery.hasNextPage) ||
                    (section.id === 'nave' && naveQuery.hasNextPage)
                  }
                  showLoadMoreButton={
                    !(
                      browseMode === section.id &&
                      (section.id === 'strong' ||
                        section.id === 'dictionary' ||
                        section.id === 'nave')
                    )
                  }
                />
              )}
              keyExtractor={(section: RelationTargetSection) => section.id}
              ListHeaderComponent={
                <>
                  {resultsHeader}
                  {showPassageBrowser ? (
                    <PassageBrowser
                      key={`${passageVersion}:${requirePassageVerse}`}
                      requireVerse={requirePassageVerse}
                      version={passageVersion}
                      onSelect={selectTarget}
                      onNavigate={() =>
                        resultsListRef.current?.scrollToOffset({ offset: 0, animated: false })
                      }
                    />
                  ) : passageSearchNotice ||
                    passageSearch.searchError ||
                    passageSearch.semanticSearchError ? (
                    <Box className="p-5 gap-2">
                      <Text>
                        {passageSearchNotice
                          ? t(
                              passageSearchNotice.retrying
                                ? 'search.rateLimitedRetrying'
                                : 'search.rateLimited',
                              { seconds: passageSearchNotice.seconds }
                            )
                          : passageSearch.searchError || passageSearch.semanticSearchError}
                      </Text>
                      <Text
                        onPress={() => {
                          void passageSearch.passageQuery.refetch()
                          if (passageSearch.canSearchSemantic)
                            void passageSearch.semanticPassageQuery.refetch()
                        }}
                      >
                        {t('Réessayer')}
                      </Text>
                    </Box>
                  ) : null}
                </>
              }
              ListEmptyComponent={
                showPassageBrowser
                  ? null
                  : isListLoading
                    ? renderLoadingState()
                    : renderEmptyState()
              }
            />
          )}
          {!deferredSearchHasValue && browseMode === 'strong' && (
            <AlphabetList letter={strongLetter} setLetter={setStrongLetter} />
          )}
          {!deferredSearchHasValue && browseMode === 'nave' && (
            <AlphabetList color="quint" letter={naveLetter} setLetter={setNaveLetter} />
          )}
          {!deferredSearchHasValue && browseMode === 'dictionary' && (
            <AlphabetList
              color="secondary"
              letter={dictionaryLetter}
              setLetter={setDictionaryLetter}
            />
          )}
        </SearchResultsContainer>
      </Container>
      <SearchSourceFiltersSheet ref={filtersRef} {...sourceFilterProps} />
      <PassageSearchFiltersSheet ref={passageFiltersRef} {...passageFilterProps} />
    </>
  )
}

export default SearchSelectionSheet
