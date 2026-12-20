import PanelSearch from '~common/ContextualPanel/PanelSearch'
import { PanelNavigationContext } from '~common/ContextualPanel/NavigationContext'
import type { PanelNavigation } from '~common/ContextualPanel/types'
import React from 'react'
import {
  Platform,
  SectionList,
  TouchableOpacity,
  useWindowDimensions,
  type SectionListRenderItem,
} from 'react-native'
import { useNavigation } from 'expo-router'
import { useAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import FiltersHeader from '~common/FiltersHeader'
import { supportsOfflineCopies } from '~desktop/isDesktop'
import { SheetHeader, SheetView, type SheetRef } from '~common/sheet'
import { useSheetScrollableRef } from '~common/sheetScrollable'
import Sheet from '~common/ContextualPanel/ContextualSheet'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { type TranslationReadingProfile, type Version } from '~helpers/bibleVersions'
import useLanguage from '~helpers/useLanguage'
import { bibleVersionAvailabilityAtom, bibleVersionGroupingAtom } from './versionCatalogState'
import {
  filterVersionCatalogByAvailability,
  getVersionCatalogLocation,
  getVersionCatalogSections,
  type BibleVersionAvailability,
  type BibleVersionGrouping,
  type VersionCatalogLabels,
  type VersionCatalogItem,
  type VersionCatalogSection,
} from './versionCatalog'
import { useOfflineResourceRegistry } from '~features/resources/useOfflineResourceRegistry'
import { useResourceAccess } from '~features/resources/resourceAccess'
const STYLE_INFO_KEYS: Record<TranslationReadingProfile, string> = {
  'word-for-word': 'versionCatalog.style.wordForWord.description',
  balanced: 'versionCatalog.style.balanced.description',
  'thought-for-thought': 'versionCatalog.style.thoughtForThought.description',
  paraphrase: 'versionCatalog.style.paraphrase.description',
}

const ESTIMATED_CATALOG_ROW_HEIGHT = 72

export const useVersionCatalog = (
  catalog: Version[],
  { resetSearchOnFocus = false }: { resetSearchOnFocus?: boolean } = {}
) => {
  const { t } = useTranslation()
  const resourceRegistry = useOfflineResourceRegistry()
  const resources = useResourceAccess()
  const navigation = useNavigation()
  const uiLanguage = useLanguage()
  const [grouping, setGrouping] = useAtom(bibleVersionGroupingAtom)
  const [query, setQuery] = React.useState('')
  const [storedAvailability, setAvailability] = useAtom(bibleVersionAvailabilityAtom)
  const downloadedVersionIds = new Set(
    [...resourceRegistry.resources.values()].flatMap(entry =>
      entry.resource.kind === 'bible' &&
      (entry.availability.status === 'available' || entry.availability.status === 'corrupt')
        ? [entry.resource.versionId]
        : []
    )
  )
  // A remembered "downloaded" filter must not open an empty selector once every
  // offline Bible has been removed.
  const availability: BibleVersionAvailability =
    storedAvailability === 'downloaded' &&
    resourceRegistry.phase === 'ready' &&
    downloadedVersionIds.size === 0
      ? 'all'
      : storedAvailability
  const [activeStyleInfo, setActiveStyleInfo] = React.useState<TranslationReadingProfile | null>(
    null
  )
  const [focusKey, setFocusKey] = React.useState(0)
  const styleInfoRef = React.useRef<SheetRef>(null)

  const labels: VersionCatalogLabels = {
    languages: {
      fr: t('versionCatalog.language.fr'),
      en: t('versionCatalog.language.en'),
      he: t('versionCatalog.language.he'),
      grc: t('versionCatalog.language.grc'),
      'he-grc': t('versionCatalog.language.heGrc'),
      la: t('versionCatalog.language.la'),
      de: t('versionCatalog.language.de'),
      es: t('versionCatalog.language.es'),
      it: t('versionCatalog.language.it'),
      nl: t('versionCatalog.language.nl'),
      pt: t('versionCatalog.language.pt'),
    },
    profiles: {
      'word-for-word': t('versionCatalog.style.wordForWord'),
      balanced: t('versionCatalog.style.balanced'),
      'thought-for-thought': t('versionCatalog.style.thoughtForThought'),
      paraphrase: t('versionCatalog.style.paraphrase'),
    },
    other: t('versionCatalog.style.other'),
  }
  const groupingLabels: Record<BibleVersionGrouping, string> = {
    alphabetical: t('versionCatalog.grouping.alphabetical'),
    language: t('versionCatalog.grouping.language'),
    style: t('versionCatalog.grouping.style'),
  }
  const availabilityLabels: Record<BibleVersionAvailability, string> = {
    all: t('versionCatalog.availability.all'),
    downloaded: t('versionCatalog.availability.downloaded'),
  }
  const onlineCatalog = !supportsOfflineCopies
    ? catalog.filter(
        version =>
          resources.capabilities.getOnlineAccess({
            kind: 'bible-text',
            versionId: version.id,
          }).status === 'remotely-readable'
      )
    : catalog
  const visibleCatalog = filterVersionCatalogByAvailability(
    onlineCatalog,
    supportsOfflineCopies ? availability : 'all',
    downloadedVersionIds
  )
  const sections = getVersionCatalogSections({
    catalog: visibleCatalog,
    grouping,
    query,
    uiLanguage,
    labels,
  })
  const filterKey = `${grouping}:${availability}:${query.trim()}`
  const reset = () => {
    setQuery('')
    setGrouping('language')
    setAvailability('all')
  }

  const resetSearch = () => setQuery('')

  React.useEffect(() => {
    if (!resetSearchOnFocus) return

    const handleFocus = () => {
      setQuery('')
      setFocusKey(current => current + 1)
    }
    handleFocus()
    const unsubscribe = navigation.addListener('focus', handleFocus)
    return () => unsubscribe()
  }, [navigation, resetSearchOnFocus])

  const openStyleInfo = (
    readingProfile: TranslationReadingProfile,
    navigation?: PanelNavigation | null
  ) => {
    if (navigation?.openScreen) {
      navigation.openScreen({
        title: labels.profiles[readingProfile],
        width: 380,
        content: () => (
          <Text className="p-3 text-[14px] leading-[22px]">
            {t(STYLE_INFO_KEYS[readingProfile])}
          </Text>
        ),
      })
      return
    }
    setActiveStyleInfo(readingProfile)
    styleInfoRef.current?.present()
  }

  const headerProps = {
    onReset: reset,
    filters: [
      {
        key: 'search',
        icon: 'search' as const,
        label: t('Rechercher'),
        value: query.trim() || undefined,
        active: Boolean(query.trim()),
        onPress: () => {},
        content: () => <PanelSearch value={query} onChange={setQuery} />,
      },
      {
        key: 'grouping',
        icon: 'list' as const,
        label: t('versionCatalog.groupBy'),
        value: groupingLabels[grouping],
        active: grouping !== 'language',
        onPress: () => {},
        options: (['language', 'alphabetical', 'style'] as const).map(value => ({
          key: value,
          label: groupingLabels[value],
          selected: grouping === value,
          onSelect: () => setGrouping(value),
        })),
      },
      ...(!supportsOfflineCopies
        ? []
        : [
            {
              key: 'availability',
              icon: 'download' as const,
              label: t('versionCatalog.availability.label'),
              value: availabilityLabels[availability],
              active: availability !== 'all',
              onPress: () => {},
              options: (['all', 'downloaded'] as const).map(value => ({
                key: value,
                label: availabilityLabels[value],
                selected: availability === value,
                onSelect: () => setAvailability(value),
              })),
            },
          ]),
    ],
  }

  const modals = (
    <>
      <Sheet
        ref={styleInfoRef}
        header={
          <SheetHeader
            title={activeStyleInfo ? labels.profiles[activeStyleInfo] : undefined}
            centerTitle
          />
        }
      >
        <SheetView className="pt-[8px] pb-[24px] px-[20px]">
          {activeStyleInfo && (
            <Text className="text-[16px] leading-[24px]">
              {t(STYLE_INFO_KEYS[activeStyleInfo])}
            </Text>
          )}
        </SheetView>
      </Sheet>
    </>
  )

  return {
    focusKey,
    filterKey,
    availability,
    grouping,
    headerProps,
    modals,
    openStyleInfo,
    query,
    resetSearch,
    sections,
    setQuery,
  }
}

type VersionCatalogHeaderProps = ReturnType<typeof useVersionCatalog>['headerProps'] & {
  title: string
  hasBackButton?: boolean
}

export const VersionCatalogHeader = ({
  title,
  hasBackButton,
  ...headerProps
}: VersionCatalogHeaderProps) => (
  <FiltersHeader title={title} hasBackButton={hasBackButton} {...headerProps} />
)

type VersionCatalogListProps = {
  sections: VersionCatalogSection[]
  grouping: BibleVersionGrouping
  query: string
  renderItem: SectionListRenderItem<VersionCatalogItem, VersionCatalogSection>
  openStyleInfo: (
    readingProfile: TranslationReadingProfile,
    navigation?: PanelNavigation | null
  ) => void
  bottomInset?: number
  revealVersionId?: string
  revealKey?: number
  scrollToTopKey?: string | number
  listHeaderComponent?: React.ReactElement
}

const scrollToCatalogVersion = (
  list: SectionList<VersionCatalogItem, VersionCatalogSection> | null,
  sections: VersionCatalogSection[],
  versionId: string
) => {
  const location = getVersionCatalogLocation(sections, versionId)
  if (!location) return false

  list?.scrollToLocation({
    ...location,
    animated: false,
    viewPosition: 0.5,
  })
  return true
}

const getEstimatedCatalogOffset = (sections: VersionCatalogSection[], versionId: string) => {
  const location = getVersionCatalogLocation(sections, versionId)
  if (!location) return null

  const precedingItemCount = sections
    .slice(0, location.sectionIndex)
    .reduce((count, section) => count + section.data.length + 1, 0)

  return (precedingItemCount + location.itemIndex) * ESTIMATED_CATALOG_ROW_HEIGHT
}

const scheduleCatalogVersionReveal = (
  list: SectionList<VersionCatalogItem, VersionCatalogSection> | null,
  sections: VersionCatalogSection[],
  versionId: string,
  onRevealed: () => void
) => {
  const estimatedOffset = getEstimatedCatalogOffset(sections, versionId)
  if (estimatedOffset === null) return null

  list?.getScrollResponder()?.scrollTo({
    animated: false,
    y: estimatedOffset,
  })

  return requestAnimationFrame(() => {
    if (scrollToCatalogVersion(list, sections, versionId)) {
      onRevealed()
    }
  })
}

export const VersionCatalogList = ({
  sections,
  grouping,
  query,
  renderItem,
  openStyleInfo,
  bottomInset = 0,
  revealVersionId,
  revealKey = 0,
  scrollToTopKey,
  listHeaderComponent,
}: VersionCatalogListProps) => {
  const panelNavigation = React.useContext(PanelNavigationContext)
  const { height: windowHeight } = useWindowDimensions()
  const isWebPanel = Platform.OS === 'web' && Boolean(panelNavigation)
  // On the web every row is rendered: rows differ in height (a description, an interlinear
  // button), so a windowed list placed them by guess and left blanks under a fast scroll.
  const isWeb = Platform.OS === 'web'
  const itemCount = sections.reduce((count, section) => count + section.data.length, 0)
  const { t } = useTranslation()
  const listRef = React.useRef<SectionList<VersionCatalogItem, VersionCatalogSection>>(null)
  const scrollableRef = useSheetScrollableRef(listRef)
  const listHeightRef = React.useRef(0)
  const previousScrollToTopKeyRef = React.useRef(scrollToTopKey)
  const revealRequestKey = `${revealKey}:${revealVersionId ?? ''}`
  // The last request revealed: a ref, so that revealing does not render every row again
  const revealedRequestKeyRef = React.useRef<string | null>(null)
  const isRevealPending = () =>
    Boolean(revealVersionId) && revealedRequestKeyRef.current !== revealRequestKey
  const markRevealed = () => {
    revealedRequestKeyRef.current = revealRequestKey
  }
  // Bumped only when SectionList could not reach the row, to try again once it is laid out
  const [revealRetry, setRevealRetry] = React.useState(0)

  React.useEffect(() => {
    if (scrollToTopKey === undefined) return
    if (previousScrollToTopKeyRef.current === scrollToTopKey) return

    previousScrollToTopKeyRef.current = scrollToTopKey

    const frame = requestAnimationFrame(() => {
      listRef.current?.getScrollResponder()?.scrollTo({ animated: false, y: 0 })
    })
    return () => cancelAnimationFrame(frame)
  }, [scrollToTopKey])

  React.useEffect(() => {
    if (
      !revealVersionId ||
      revealedRequestKeyRef.current === revealRequestKey ||
      listHeightRef.current <= 0
    )
      return

    const frame = scheduleCatalogVersionReveal(listRef.current, sections, revealVersionId, () => {
      revealedRequestKeyRef.current = revealRequestKey
    })

    return () => {
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [revealRequestKey, revealRetry, revealVersionId, sections])

  function revealSelectedVersion() {
    if (!isRevealPending() || !revealVersionId || listHeightRef.current <= 0) return

    scheduleCatalogVersionReveal(listRef.current, sections, revealVersionId, markRevealed)
  }

  return (
    <SectionList<VersionCatalogItem, VersionCatalogSection>
      ref={scrollableRef}
      style={isWebPanel ? { maxHeight: Math.min(420, windowHeight * 0.65) } : undefined}
      contentContainerStyle={{
        paddingTop: 0,
        paddingBottom: bottomInset,
        flexGrow: sections.length ? undefined : 1,
      }}
      stickySectionHeadersEnabled
      sections={sections}
      keyExtractor={item => item.id}
      // Native: about a screen of rows, which the sheet waits for before it opens
      initialNumToRender={isWeb ? Math.max(itemCount, 12) : 12}
      getItemLayout={
        isWeb
          ? undefined
          : (_, index) => ({
              index,
              length: ESTIMATED_CATALOG_ROW_HEIGHT,
              offset: ESTIMATED_CATALOG_ROW_HEIGHT * index,
            })
      }
      onLayout={event => {
        listHeightRef.current = event.nativeEvent.layout.height
        revealSelectedVersion()
      }}
      onContentSizeChange={revealSelectedVersion}
      onScrollToIndexFailed={({ averageItemLength, index }) => {
        revealedRequestKeyRef.current = null
        setRevealRetry(retry => retry + 1)
        listRef.current?.getScrollResponder()?.scrollTo({
          animated: false,
          y: (averageItemLength || ESTIMATED_CATALOG_ROW_HEIGHT) * index,
        })
      }}
      ListHeaderComponent={listHeaderComponent}
      renderSectionHeader={({ section }) => {
        if (grouping === 'alphabetical') return null
        return (
          // Sticky, so it takes the sheet's own ground to cover the rows scrolling under it.
          <Box className="overflow-hidden border-continuous min-h-[40px] pl-[20px] pr-[8px] pt-[10px] flex-row items-center bg-reverse">
            <Text className="flex-[1] text-[13px] text-grey" accessibilityRole="header">
              {section.title}
            </Text>
            {grouping === 'style' && section.readingProfile && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t('versionCatalog.styleInfo', { style: section.title })}
                hitSlop={12}
                style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
                onPress={() => openStyleInfo(section.readingProfile!, panelNavigation)}
              >
                <FeatherIcon name="info" size={16} color="tertiary" />
              </TouchableOpacity>
            )}
          </Box>
        )
      }}
      renderItem={renderItem}
      ListEmptyComponent={
        <Box className="overflow-hidden border-continuous flex-[1] items-center justify-center px-[32px]">
          <FeatherIcon name="search" size={28} color="tertiary" />
          <Text className="mt-[12px] text-[16px] text-tertiary text-center">
            {query.trim()
              ? t('Aucun résultat trouvé pour "{{query}}"', { query: query.trim() })
              : t('Aucun résultat')}
          </Text>
        </Box>
      }
    />
  )
}
