import HeaderAction from '~common/ContextualPanel/HeaderAction'
import PanelSearch from '~common/ContextualPanel/PanelSearch'
import {
  COMMENTARY_CATALOG,
  type CommentaryCatalogEntry,
  type CommentaryLanguage,
} from '@bible-strong/resource-catalog/commentaries'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import React from 'react'
import { Platform, SectionList, TouchableOpacity } from 'react-native'
import { supportsOfflineCopies } from '~desktop/isDesktop'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import FiltersHeader from '~common/FiltersHeader'
import MultipleChoiceFilterModal from '~common/MultipleChoiceFilterModal'
import SearchFilterModal from '~common/SearchFilterModal'
import { SheetHeader, type SheetRef } from '~common/sheet'
import Sheet from '~common/ContextualPanel/ContextualSheet'
import Box from '~common/ui/Box'
import Checkbox from '~common/ui/Checkbox'
import { FeatherIcon } from '~common/ui/Icon'
import { ListSectionTitle, ListSeparator } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { useOfflineResourceRegistry } from '~features/resources/useOfflineResourceRegistry'
import { createOfflineCopyId } from '~helpers/offlineCopyId'
import CommentaryOfflineDetailsSheet from './CommentaryOfflineDetailsSheet'
import {
  COMMENTARY_CURRENTS,
  COMMENTARY_TRADITIONS,
  getCommentaryTaxonomyLabelKey,
  matchesCommentaryTaxonomyFilters,
  toggleCommentaryTaxonomyFilter,
} from './commentaryCatalogFilters'
import {
  createCommentaryProjectionId,
  MAX_SELECTED_COMMENTARIES,
  parseCommentaryProjectionId,
  reorderCommentarySelection,
  toggleCommentarySelection,
  type CommentaryProjectionId,
} from './commentarySelection'
import SelectedCommentariesHeader from './SelectedCommentariesHeader'
import type { RootState } from '~redux/modules/reducer'
import {
  reorderSettingsCommentarySelection,
  setSettingsCommentarySelection,
} from '~redux/modules/user'
type Props = {
  sheetRef?: React.RefObject<SheetRef | null>
  inline?: boolean
  onOpenDetails?: (projection: CommentaryProjection) => void
}

export type CommentaryProjection = {
  entry: CommentaryCatalogEntry
  language: CommentaryLanguage
  projectionId: CommentaryProjectionId
}

type CommentarySection = {
  title: string
  data: CommentaryProjection[]
}

const ROW_PADDING_LEFT = 20
const CHECKBOX_SLOT = 48

/** Rows are split by a hairline that starts where their title starts. */
const SelectorRowSeparator = () => <ListSeparator inset={ROW_PADDING_LEFT + CHECKBOX_SLOT} />

const CommentarySelectorItem = ({
  projection,
  selected,
  installed,
  selectionDisabled,
  onToggle,
  onOpenDetails,
}: {
  projection: CommentaryProjection
  selected: boolean
  installed: boolean
  selectionDisabled: boolean
  onToggle: () => void
  onOpenDetails: () => void
}) => {
  const { t } = useTranslation()
  const { entry } = projection

  return (
    <Box
      className="overflow-hidden border-continuous min-h-[76px] pr-[4px] py-[12px]"
      style={{ paddingLeft: ROW_PADDING_LEFT }}
    >
      <Box className="overflow-hidden border-continuous flex-[1] flex-row items-center">
        <TouchableOpacity
          style={{ flex: 1 }}
          disabled={selectionDisabled}
          onPress={onToggle}
          accessibilityRole="checkbox"
          accessibilityLabel={`${t('commentaries.selector.title')}: ${entry.title}`}
          accessibilityState={{ checked: selected, disabled: selectionDisabled }}
        >
          <Box
            className="overflow-hidden border-continuous flex-[1] flex-row items-center"
            style={{ opacity: selectionDisabled ? 0.45 : 1 }}
          >
            <Box
              className="overflow-hidden border-continuous min-h-[48px] items-center justify-center"
              style={{ width: CHECKBOX_SLOT }}
            >
              <Checkbox checked={selected} size={22} />
            </Box>
            <Box className="overflow-hidden border-continuous flex-[1]">
              <Text
                className="text-[16px]"
                numberOfLines={2}
                style={{ fontWeight: selected ? 'bold' : undefined }}
              >
                {entry.title}
              </Text>
              <Text className="text-tertiary text-[11px] mt-[3px]" numberOfLines={1}>
                {entry.author}
              </Text>
            </Box>
            {installed && supportsOfflineCopies && (
              <Box className="overflow-hidden border-continuous w-[30px] h-[28px] items-center justify-center">
                <FeatherIcon name="cloud" size={18} color="primary" />
              </Box>
            )}
          </Box>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('commentaries.details.manage', { commentary: entry.title })}
          onPress={event => {
            event.stopPropagation()
            onOpenDetails()
          }}
        >
          <Box className="overflow-hidden border-continuous w-[48px] min-h-[48px] items-center justify-center">
            <FeatherIcon name="more-horizontal" size={20} color="default" />
          </Box>
        </TouchableOpacity>
      </Box>
    </Box>
  )
}

const CommentarySelectorSheet = ({ sheetRef, inline = false, onOpenDetails }: Props) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const dispatch = useDispatch()
  const resourceRegistry = useOfflineResourceRegistry()
  const selected = useSelector((state: RootState) => state.user.bible.settings.commentarySelection)
  const [query, setQuery] = React.useState('')
  const [traditions, setTraditions] = React.useState<string[]>([])
  const [currents, setCurrents] = React.useState<string[]>([])
  const [limitReached, setLimitReached] = React.useState(false)
  const selectionCount = `${selected.length}/${MAX_SELECTED_COMMENTARIES}`
  const [detailsProjection, setDetailsProjection] = React.useState<CommentaryProjection>()
  const searchRef = React.useRef<SheetRef>(null)
  const traditionsRef = React.useRef<SheetRef>(null)
  const currentsRef = React.useRef<SheetRef>(null)
  const detailsRef = React.useRef<SheetRef>(null)
  const listRef = React.useRef<SectionList<CommentaryProjection, CommentarySection>>(null)
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const projections = React.useMemo(
    () =>
      COMMENTARY_CATALOG.flatMap(entry =>
        entry.languages.map(language => ({
          entry,
          language,
          projectionId: createCommentaryProjectionId(entry.id, language),
        }))
      ),
    []
  )
  const installedProjectionIds = new Set(
    projections.flatMap(projection => {
      const itemId = createOfflineCopyId({
        kind: 'commentary',
        resourceId: projection.entry.publicationId,
        language: projection.language,
      })
      const availability = resourceRegistry.resources.get(itemId)?.availability
      return availability?.status === 'available' ? [projection.projectionId] : []
    })
  )
  const selectedProjections = React.useMemo(
    () =>
      selected.flatMap(projectionId => {
        const projection = parseCommentaryProjectionId(projectionId)
        if (!projection) return []
        const entry = COMMENTARY_CATALOG.find(candidate => candidate.id === projection.resourceId)
        return entry ? [{ ...projection, entry }] : []
      }),
    [selected]
  )

  const sections: CommentarySection[] = React.useMemo(
    () =>
      (['fr', 'en'] as const)
        .map(language => ({
          title: t(`versionCatalog.language.${language}`),
          data: projections.filter(projection => {
            if (projection.language !== language) return false
            const { entry } = projection
            if (!matchesCommentaryTaxonomyFilters(entry, traditions, currents)) return false
            const searchable = [
              entry.title,
              entry.author,
              entry.shortName,
              entry.tradition,
              ...entry.tags,
              entry.description[language] ?? '',
            ]
              .join(' ')
              .toLocaleLowerCase()
            return !normalizedQuery || searchable.includes(normalizedQuery)
          }),
        }))
        .filter(section => section.data.length > 0),
    [currents, normalizedQuery, projections, t, traditions]
  )

  const toggle = (projectionId: CommentaryProjectionId) => {
    const result = toggleCommentarySelection(selected, projectionId)
    setLimitReached(result.limitReached)
    if (!result.limitReached) dispatch(setSettingsCommentarySelection(result.selected))
  }

  const removeSelection = React.useCallback(
    (projectionId: CommentaryProjectionId) => {
      dispatch(
        setSettingsCommentarySelection(selected.filter(candidate => candidate !== projectionId))
      )
    },
    [dispatch, selected]
  )

  const moveSelection = React.useCallback(
    (fromIndex: number, toIndex: number) => {
      dispatch(
        reorderSettingsCommentarySelection(reorderCommentarySelection(selected, fromIndex, toIndex))
      )
    },
    [dispatch, selected]
  )

  const reorderSelection = React.useCallback(
    (projectionIds: CommentaryProjectionId[]) => {
      dispatch(reorderSettingsCommentarySelection(projectionIds))
    },
    [dispatch]
  )

  const openDetails = (projection: CommentaryProjection) => {
    if (onOpenDetails) {
      onOpenDetails(projection)
      return
    }
    setDetailsProjection(projection)
    requestAnimationFrame(() => detailsRef.current?.present())
  }

  const taxonomyLabel = (value: string) => t(getCommentaryTaxonomyLabelKey(value))
  const selectionSummary = (values: readonly string[], emptyLabel: string) => {
    if (values.length === 0) return emptyLabel
    if (values.length === 1) return taxonomyLabel(values[0])
    return t('commentaries.filters.selectedCount', { count: values.length })
  }

  const Container = inline ? InlineCommentaryContainer : Sheet
  const isWebPanel = inline || Platform.OS === 'web'
  const FilterPlacement = isWebPanel ? HeaderAction : React.Fragment
  return (
    <>
      <Container
        ref={sheetRef}
        snapPoints={[1]}
        backgroundColor={theme.colors.reverse}
        scrollableOptions={{ scrollingExpandsSheet: false }}
        scrollableRef={listRef}
        onPresentStart={() => {
          setQuery('')
          setLimitReached(false)
        }}
        header={
          <>
            {Platform.OS === 'web' && !inline && (
              <SheetHeader title={t('commentaries.selector.title')} subTitle={selectionCount} />
            )}
            <FilterPlacement>
              <FiltersHeader
                buttonOnly={isWebPanel}
                title={
                  isWebPanel ? (
                    ''
                  ) : (
                    <>
                      {t('commentaries.selector.title')}
                      <Text className="text-tertiary font-normal">{`  ${selectionCount}`}</Text>
                    </>
                  )
                }
                onReset={() => {
                  setQuery('')
                  setTraditions([])
                  setCurrents([])
                }}
                filters={[
                  {
                    key: 'search',
                    icon: 'search',
                    label: t('Rechercher'),
                    value: query.trim() || undefined,
                    active: Boolean(query.trim()),
                    onPress: () => searchRef.current?.present(),
                    content: inline
                      ? () => <PanelSearch value={query} onChange={setQuery} />
                      : undefined,
                  },
                  {
                    key: 'traditions',
                    options: inline
                      ? COMMENTARY_TRADITIONS.map(value => ({
                          key: value,
                          label: taxonomyLabel(value),
                          selected: traditions.includes(value),
                          onSelect: () =>
                            setTraditions(selected =>
                              toggleCommentaryTaxonomyFilter(selected, value)
                            ),
                        }))
                      : undefined,
                    showCheckbox: true,
                    icon: 'book-open',
                    label: t('commentaries.filters.traditions'),
                    value: selectionSummary(traditions, t('Toutes')),
                    active: traditions.length > 0,
                    onPress: () => traditionsRef.current?.present(),
                  },
                  {
                    key: 'currents',
                    options: inline
                      ? COMMENTARY_CURRENTS.map(value => ({
                          key: value,
                          label: taxonomyLabel(value),
                          selected: currents.includes(value),
                          onSelect: () =>
                            setCurrents(selected =>
                              toggleCommentaryTaxonomyFilter(selected, value)
                            ),
                        }))
                      : undefined,
                    showCheckbox: true,
                    icon: 'tag',
                    label: t('commentaries.filters.currents'),
                    value: selectionSummary(currents, t('Tous')),
                    active: currents.length > 0,
                    onPress: () => currentsRef.current?.present(),
                  },
                ]}
              />
            </FilterPlacement>
            <SelectedCommentariesHeader
              items={selectedProjections}
              onRemove={removeSelection}
              onMove={moveSelection}
              onReorder={reorderSelection}
            />
          </>
        }
      >
        <SectionList<CommentaryProjection, CommentarySection>
          ref={listRef}
          sections={sections}
          stickySectionHeadersEnabled
          keyboardShouldPersistTaps="handled"
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          keyExtractor={item => item.projectionId}
          contentContainerStyle={{
            paddingBottom: insets.bottom,
            flexGrow: sections.length ? undefined : 1,
          }}
          ListHeaderComponent={
            limitReached ? (
              // A warning takes a tint of its own colour, which reads the same in every theme.
              <Box
                className="overflow-hidden border-continuous mx-[20px] mt-[12px] px-[14px] py-[10px] rounded-[12px]"
                style={{ backgroundColor: colorWithOpacity(theme.colors.quart, 0.1) }}
              >
                <Text className="text-quart text-[12px]">
                  {t('commentaries.selector.limit', { max: MAX_SELECTED_COMMENTARIES })}
                </Text>
              </Box>
            ) : null
          }
          renderSectionHeader={({ section }) => (
            // Sticky, so it takes the sheet's own ground to cover the rows scrolling under it.
            <Box className="overflow-hidden border-continuous bg-reverse px-[20px] pt-[18px] pb-[6px]">
              <ListSectionTitle className="m-[0px]">{section.title}</ListSectionTitle>
            </Box>
          )}
          ItemSeparatorComponent={SelectorRowSeparator}
          renderItem={({ item }) => {
            const isSelected = selected.includes(item.projectionId)
            return (
              <CommentarySelectorItem
                projection={item}
                selected={isSelected}
                installed={installedProjectionIds.has(item.projectionId)}
                selectionDisabled={!isSelected && selected.length >= MAX_SELECTED_COMMENTARIES}
                onToggle={() => toggle(item.projectionId)}
                onOpenDetails={() => openDetails(item)}
              />
            )
          }}
          ListEmptyComponent={
            <Box className="overflow-hidden border-continuous flex-[1] items-center justify-center px-[32px]">
              <FeatherIcon name="search" size={28} color="tertiary" />
              <Text className="mt-[12px] text-[16px] text-tertiary text-center">
                {t('Aucun résultat trouvé pour "{{query}}"', { query: query.trim() })}
              </Text>
            </Box>
          }
        />
      </Container>
      <SearchFilterModal
        ref={searchRef}
        title={t('Rechercher')}
        placeholder={t('commentaries.selector.search')}
        value={query}
        onChange={setQuery}
      />
      <MultipleChoiceFilterModal
        ref={traditionsRef}
        title={t('commentaries.filters.traditions')}
        selectedValues={traditions}
        options={COMMENTARY_TRADITIONS.map(value => ({ value, label: taxonomyLabel(value) }))}
        onToggle={value =>
          setTraditions(selected => toggleCommentaryTaxonomyFilter(selected, value))
        }
      />
      <MultipleChoiceFilterModal
        ref={currentsRef}
        title={t('commentaries.filters.currents')}
        selectedValues={currents}
        options={COMMENTARY_CURRENTS.map(value => ({ value, label: taxonomyLabel(value) }))}
        onToggle={value => setCurrents(selected => toggleCommentaryTaxonomyFilter(selected, value))}
      />
      <CommentaryOfflineDetailsSheet sheetRef={detailsRef} projection={detailsProjection} />
    </>
  )
}

const InlineCommentaryContainer = ({
  children,
  header,
}: import('~common/sheet').SheetProps & { ref?: React.Ref<SheetRef> }) => (
  <Box>
    {header as React.ReactNode}
    {children}
  </Box>
)

export default CommentarySelectorSheet
