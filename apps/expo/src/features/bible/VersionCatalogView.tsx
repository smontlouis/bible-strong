import { PanelNavigationContext } from '~common/ContextualPanel/NavigationContext'
import React from 'react'
import {
  Platform,
  SectionList,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  type SectionListRenderItem,
} from 'react-native'
import { useNavigation } from 'expo-router'
import { useAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import FiltersHeader from '~common/FiltersHeader'
import SheetSearchInput from '~common/SheetSearchInput'
import { supportsOfflineCopies } from '~desktop/isDesktop'
import { useSheetScrollableRef } from '~common/sheetScrollable'
import Box from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { FeatherIcon } from '~common/ui/Icon'
import { ListSectionTitle, ListSeparator } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { type Version } from '~helpers/bibleVersions'
import useLanguage from '~helpers/useLanguage'
import { useTheme } from '~themes/ThemeProvider'
import { bibleVersionAvailabilityAtom } from './versionCatalogState'
import {
  FAVORITE_VERSIONS_SECTION,
  filterVersionCatalogByAvailability,
  getVersionCatalogLocation,
  getVersionCatalogSections,
  type BibleVersionAvailability,
  type VersionCatalogLabels,
  type VersionCatalogItem,
  type VersionCatalogSection,
} from './versionCatalog'
import {
  getVersionLanguageLabel,
  useExpandedBibleVersionSections,
  useFavoriteBibleVersions,
  useHiddenBibleVersionSections,
} from './versionPreferences'
import { useOfflineResourceRegistry } from '~features/resources/useOfflineResourceRegistry'
import { useResourceAccess } from '~features/resources/resourceAccess'
import FavoriteStar from './FavoriteStar'
import LanguageFlag from './LanguageFlag'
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
  const { favoriteVersionIds } = useFavoriteBibleVersions()
  const { expandedSections, toggleSection } = useExpandedBibleVersionSections()
  const { hiddenSections, toggleHiddenSection, showAllSections } = useHiddenBibleVersionSections()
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
  const [focusKey, setFocusKey] = React.useState(0)

  const labels: VersionCatalogLabels = {
    favorites: t('versionCatalog.favorites'),
    section: key => getVersionLanguageLabel(t, key, uiLanguage),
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
    query,
    uiLanguage,
    labels,
    favoriteVersionIds,
    expandedSections,
    hiddenSections,
  })
  // Every language of the catalog, in the list's order, for the language filter
  const languageSections = getVersionCatalogSections({
    catalog: onlineCatalog,
    query: '',
    uiLanguage,
    labels,
    expandedSections: [],
  })
  const shownLanguageCount = languageSections.filter(
    section => !hiddenSections.includes(section.key)
  ).length
  const filterKey = `${availability}:${query.trim()}`
  const reset = () => {
    setQuery('')
    setAvailability('all')
    showAllSections()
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

  const headerProps = {
    onReset: reset,
    filters: [
      {
        key: 'languages',
        icon: 'globe' as const,
        label: t('versionCatalog.languages'),
        value: t('versionCatalog.languagesCount', {
          count: shownLanguageCount,
          total: languageSections.length,
        }),
        active: shownLanguageCount < languageSections.length,
        onPress: () => {},
        showCheckbox: true,
        options: languageSections.map(section => ({
          key: section.key,
          label: section.title,
          selected: !hiddenSections.includes(section.key),
          onSelect: () => toggleHiddenSection(section.key),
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

  return {
    focusKey,
    filterKey,
    availability,
    headerProps,
    query,
    resetSearch,
    sections,
    setQuery,
    toggleSection,
  }
}

type VersionCatalogHeaderProps = ReturnType<typeof useVersionCatalog>['headerProps'] & {
  title: string
  hasBackButton?: boolean
  query: string
  onQueryChange: (query: string) => void
}

/** The title with the filters, and the search right under it. */
export const VersionCatalogHeader = ({
  title,
  hasBackButton,
  query,
  onQueryChange,
  ...headerProps
}: VersionCatalogHeaderProps) => {
  const { t } = useTranslation()
  return (
    <FiltersHeader title={title} hasBackButton={hasBackButton} {...headerProps}>
      <Box className="overflow-visible border-continuous px-[15px] pb-[5px]">
        <SheetSearchInput
          value={query}
          onChangeText={onQueryChange}
          onDelete={() => onQueryChange('')}
          placeholder={t('Rechercher')}
          returnKeyType="search"
          // Version codes are not words: « blivre » became « J'ouvre »
          autoCorrect={false}
        />
      </Box>
    </FiltersHeader>
  )
}

/** The title of the group of languages, above the first of their cards. */
const LanguagesTitle = () => {
  const { t } = useTranslation()
  return (
    <ListSectionTitle className="mx-[24px] mt-[22px] mb-[1px]">
      {t('versionCatalog.languagesTitle')}
    </ListSectionTitle>
  )
}

/**
 * The favourites take a title above their card; a language is the first row of its own card.
 * Sticky, so it takes the canvas edge to edge to cover the cards scrolling under it.
 */
const VersionCatalogSectionHeader = ({
  section,
  onToggle,
}: {
  section: VersionCatalogSection
  onToggle?: (key: string) => void
}) => {
  const { t } = useTranslation()
  if (section.key === FAVORITE_VERSIONS_SECTION) {
    return (
      <Box className="overflow-hidden border-continuous flex-row items-center gap-[6px] px-[24px] pt-[14px] pb-[9px] bg-canvas">
        <FavoriteStar size={14} />
        <ListSectionTitle className="m-[0px]">{section.title}</ListSectionTitle>
      </Box>
    )
  }

  const count = t('versionCatalog.versionCount', { count: section.versionCount })
  const toggle = section.collapsible && onToggle ? () => onToggle(section.key) : undefined

  return (
    <Box className="overflow-hidden border-continuous px-[20px] pt-[8px] bg-canvas">
      <Box
        className={twMerge(
          'overflow-hidden border-continuous bg-surface rounded-t-[16px]',
          section.collapsed && 'rounded-b-[16px]'
        )}
      >
        <TouchableOpacity
          accessibilityRole={toggle ? 'button' : 'header'}
          accessibilityState={toggle ? { expanded: !section.collapsed } : undefined}
          accessibilityLabel={`${section.title}, ${count}`}
          disabled={!toggle}
          onPress={toggle}
        >
          <Box className="overflow-hidden border-continuous min-h-[52px] px-[14px] py-[8px] flex-row items-center">
            <Box className="overflow-hidden border-continuous mr-[12px]">
              <LanguageFlag language={section.key} size={24} />
            </Box>
            <Text className="flex-[1] text-[16px]">{section.title}</Text>
            {toggle && (
              <FeatherIcon
                name={section.collapsed ? 'chevron-down' : 'chevron-up'}
                size={18}
                color="tertiary"
              />
            )}
          </Box>
        </TouchableOpacity>
        {!section.collapsed && <ListSeparator inset={0} overlay />}
      </Box>
    </Box>
  )
}

/** One row as a slice of its section's card: the last rounds it, as does the first favourite. */
const VersionCatalogRow = ({
  section,
  index,
  children,
}: React.PropsWithChildren<{ section: VersionCatalogSection; index: number }>) => {
  const isFirst = index === 0 && section.key === FAVORITE_VERSIONS_SECTION
  const isLast = index === section.data.length - 1
  return (
    <Box
      className={twMerge(
        'border-continuous overflow-hidden mx-[20px] bg-surface',
        isFirst && 'rounded-t-[16px]',
        isLast && 'rounded-b-[16px]'
      )}
    >
      {/* The hairline under the last row goes past the card, which clips it */}
      <Box style={isLast ? { marginBottom: -StyleSheet.hairlineWidth } : undefined}>{children}</Box>
    </Box>
  )
}

type VersionCatalogListProps = {
  sections: VersionCatalogSection[]
  query: string
  renderItem: SectionListRenderItem<VersionCatalogItem, VersionCatalogSection>
  /** Folds or unfolds a section. */
  onToggleSection?: (key: string) => void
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
  isCurrent: () => boolean,
  onRevealed: () => void
) => {
  const estimatedOffset = getEstimatedCatalogOffset(sections, versionId)
  if (estimatedOffset === null) return null

  list?.getScrollResponder()?.scrollTo({
    animated: false,
    y: estimatedOffset,
  })

  return requestAnimationFrame(() => {
    // A search typed meanwhile: the location is for rows the list no longer has
    if (!isCurrent()) return
    if (scrollToCatalogVersion(list, sections, versionId)) {
      onRevealed()
    }
  })
}

export const VersionCatalogList = ({
  sections,
  query,
  renderItem,
  onToggleSection,
  bottomInset = 0,
  revealVersionId,
  revealKey = 0,
  scrollToTopKey,
  listHeaderComponent,
}: VersionCatalogListProps) => {
  const panelNavigation = React.useContext(PanelNavigationContext)
  const { height: windowHeight } = useWindowDimensions()
  const theme = useTheme()
  const isWebPanel = Platform.OS === 'web' && Boolean(panelNavigation)
  // On the web every row is rendered: rows differ in height (a description, an interlinear
  // button), so a windowed list placed them by guess and left blanks under a fast scroll.
  const isWeb = Platform.OS === 'web'
  const itemCount = sections.reduce((count, section) => count + section.data.length, 0)
  const { t } = useTranslation()
  const listRef = React.useRef<SectionList<VersionCatalogItem, VersionCatalogSection>>(null)
  const scrollableRef = useSheetScrollableRef(listRef)
  const listHeightRef = React.useRef(0)
  const sectionsRef = React.useRef(sections)
  React.useLayoutEffect(() => {
    sectionsRef.current = sections
  }, [sections])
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

    const frame = scheduleCatalogVersionReveal(
      listRef.current,
      sections,
      revealVersionId,
      () => sectionsRef.current === sections,
      () => {
        revealedRequestKeyRef.current = revealRequestKey
      }
    )

    return () => {
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [revealRequestKey, revealRetry, revealVersionId, sections])

  // The reader who opens a language starts at its top, not at the version they read
  const toggleSection = (key: string) => {
    markRevealed()
    onToggleSection?.(key)
  }

  function revealSelectedVersion() {
    if (!isRevealPending() || !revealVersionId || listHeightRef.current <= 0) return

    scheduleCatalogVersionReveal(
      listRef.current,
      sections,
      revealVersionId,
      () => sectionsRef.current === sections,
      markRevealed
    )
  }

  return (
    <SectionList<VersionCatalogItem, VersionCatalogSection>
      // Without a sticky header (no result), the scroll view stops following its offset: a new one,
      // or the headers come back where the list was scrolled before
      key={sections.length ? 'sections' : 'empty'}
      ref={scrollableRef}
      style={{
        backgroundColor: theme.colors.canvas,
        ...(isWebPanel ? { maxHeight: Math.min(420, windowHeight * 0.65) } : {}),
      }}
      contentContainerStyle={{
        paddingTop: 0,
        paddingBottom: bottomInset + 8,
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
      renderSectionHeader={({ section }) => (
        <VersionCatalogSectionHeader
          section={section}
          onToggle={onToggleSection && toggleSection}
        />
      )}
      // Under the favourites rather than in a header, where it would stick with a language
      renderSectionFooter={({ section }) =>
        section.key === FAVORITE_VERSIONS_SECTION && sections.length > 1 ? <LanguagesTitle /> : null
      }
      renderItem={info => (
        <VersionCatalogRow section={info.section} index={info.index}>
          {renderItem(info)}
        </VersionCatalogRow>
      )}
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
