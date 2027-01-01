import { pageContentStyle } from '~common/ui/PageContent'
import { type SheetRef } from '~common/sheet'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { FlatList, Platform } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'
import { useAtom, useSetAtom } from 'jotai/react'
import Empty from '~common/Empty'
import FiltersHeader from '~common/FiltersHeader'
import RenameModal from '~common/RenameModal'
import Box, { usePageBottomInset } from '~common/ui/Box'
import FabButton from '~common/ui/FabButton'
import FormSheetScreen from '~common/ui/FormSheetScreen'
import { useSheet } from '~helpers/useSheet'
import useLogin from '~helpers/useLogin'
import { useMediaQueriesArray } from '~helpers/useMediaQueries'
import { updateStudy } from '~redux/modules/user'
import { useTranslation } from 'react-i18next'
import { Tag } from '~common/types'
import { useTabContext } from '~features/app-switcher/context/TabContext'
import generateUUID from '~helpers/generateUUID'
import { RootState } from '~redux/modules/reducer'
import { selectRelationCountsByEndpointIdentity } from '~redux/selectors/bible'
import { unifiedTagsModalAtom } from '~state/app'
import { endpointIdentity } from '~features/studyRelations/domain'
import { getRelatedVerses } from '~features/studyRelations/relatedVerses'
import { createStudyEndpoint } from '~features/studyRelations/endpoints'
import { useOpenEntityRelations } from '~features/studyRelations/useOpenEntityRelations'
import { useResolveNewTabSelection } from '~features/app-switcher/utils/useResolveNewTabSelection'
import { useCanGoBackInStack } from '~navigation/useCanGoBackInStack'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import StudyItem from './StudyItem'
import StudyDraggable from './drag/StudyItem'
import { createStudyEntityEmbedPayload } from './studyEntityEmbeds'
import ReadPassageList, { ShowAllButton } from '~features/app-switcher/ReadPassageList'
import { useReadPassage } from '~features/app-switcher/useReadPassage'
import { isInReadPassage } from '~state/readPassage'
import { getStudyVerses } from './studyVerses'
import StudySettingsModal from './StudySettingsModal'
import ChoiceFilterModal from '~common/ChoiceFilterModal'
import { useEntityListQueryFilters } from '~common/EntityListQueryFilters'
import { queryEntityList, type EntityListSort } from '~features/entityListQuery/entityListQuery'
import {
  defaultStudiesListQueryState,
  shouldClearPersistedReferenceFilter,
  studiesListQueryAtom,
  type StudiesListQueryState,
} from '~state/entityListFilters'
import { selectStudyListRows } from '~redux/selectors/studies'
type StudiesScreenProps = {
  hasBackButton?: boolean
  isFormSheet?: boolean
  isNewTabSelection?: boolean
  newTabId?: string
  onStudySelect?: (studyId: string) => void
}

const StudiesScreen = ({
  hasBackButton,
  isFormSheet = false,
  isNewTabSelection = false,
  newTabId,
  onStudySelect,
}: StudiesScreenProps) => {
  const pushRouteOnce = usePushRouteOnce()
  const { t } = useTranslation()
  const resolveNewTabSelection = useResolveNewTabSelection(newTabId)
  const canGoBackInStack = useCanGoBackInStack()
  const showBackButton = isFormSheet ? canGoBackInStack : hasBackButton
  const { isLogged } = useLogin()
  const { isInTab } = useTabContext()
  const dispatch = useDispatch()
  const r = useMediaQueriesArray()
  const [listWidth, setListWidth] = useState(0)
  const bottomInset = usePageBottomInset()
  const columns =
    Platform.OS === 'web' ? (listWidth >= 1000 ? 4 : listWidth >= 720 ? 3 : 2) : r([2, 2, 3, 3])

  const setUnifiedTagsModal = useSetAtom(unifiedTagsModalAtom)
  const [studySettingsId, setStudySettingsId] = useState<string | false>(false)
  const { ref: studySettingsModalRef, open: openStudySettingsModal } = useSheet()
  const openEntityRelations = useOpenEntityRelations()
  const renameModalRef = useRef<SheetRef>(null)
  const publicationModalRef = useRef<SheetRef>(null)
  const [studyToRename, setStudyToRename] = useState<{ id: string; title: string } | null>(null)
  const [pendingStudyId, setPendingStudyId] = useState<string | null>(null)

  const openStudySettings = (studyId: string) => {
    setStudySettingsId(studyId)
    openStudySettingsModal()
  }

  const openRenameModal = (data: { id: string; title: string }) => {
    setStudyToRename(data)
    renameModalRef.current?.present()
  }

  const onStudyPress = (studyId: string) => {
    if (isNewTabSelection) {
      const study = studies.find(candidate => candidate.id === studyId)

      resolveNewTabSelection({
        id: newTabId || 'new',
        title: study?.title || t('Études'),
        isRemovable: true,
        type: 'study',
        data: {
          studyId,
        },
      })
      return
    }

    if (isInTab && onStudySelect) {
      onStudySelect(studyId)
    } else {
      pushRouteOnce({
        pathname: '/edit-study',
        params: { studyId },
      })
    }
  }

  const [queryState, setQueryState] = useAtom(studiesListQueryAtom)
  const tags = useSelector((state: RootState) => state.user.bible.tags)
  const tagsReady = useSelector((state: RootState) => !state.user.id || state.user.sync.loaded.tags)
  const selectedChip = queryState.tagId ? tags[queryState.tagId] || null : null

  useEffect(() => {
    if (
      shouldClearPersistedReferenceFilter({
        hasReference: Boolean(queryState.tagId),
        referenceExists: Boolean(queryState.tagId && tags[queryState.tagId]),
        referenceDataReady: tagsReady,
      })
    ) {
      setQueryState(state => ({ ...state, tagId: null }))
    }
  }, [queryState.tagId, setQueryState, tags, tagsReady])

  const openTagsModal = () => {
    setUnifiedTagsModal({
      mode: 'filter',
      selectedTag: selectedChip ?? undefined,
      onSelect: (tag?: Tag) => setQueryState(state => ({ ...state, tagId: tag?.id || null })),
    })
  }

  const studies = useSelector(selectStudyListRows)
  const relationCountsByEndpoint = useSelector(selectRelationCountsByEndpointIdentity)

  const pendingStudy = useSelector((state: RootState) =>
    pendingStudyId ? state.user.bible.studies[pendingStudyId] : null
  )

  // Open the study when a new study is created
  const openPendingStudy = useEffectEvent((studyId: string) => onStudyPress(studyId))
  useEffect(() => {
    if (pendingStudyId && pendingStudy) {
      openPendingStudy(pendingStudyId)
      setPendingStudyId(null)
    }
  }, [pendingStudy, pendingStudyId])

  const sortOptions = [
    { value: 'newest', label: t('entityList.sort.newest') },
    { value: 'oldest', label: t('entityList.sort.oldest') },
    { value: 'created-newest', label: t('entityList.sort.createdNewest') },
    { value: 'created-oldest', label: t('entityList.sort.createdOldest') },
    { value: 'title-asc', label: t('entityList.sort.titleAsc') },
    { value: 'title-desc', label: t('entityList.sort.titleDesc') },
  ] satisfies readonly { value: EntityListSort; label: string }[]
  const queryFilters = useEntityListQueryFilters({
    query: queryState.query,
    sort: queryState.sort,
    sortOptions,
    onQueryChange: query => setQueryState(state => ({ ...state, query })),
    onSortChange: sort => setQueryState(state => ({ ...state, sort })),
  })
  const publicationLabels: Record<StudiesListQueryState['publication'], string> = {
    all: t('Tous'),
    draft: t('Non publiées'),
    published: t('Publiées'),
  }
  const passage = useReadPassage()
  const isFollowed = !!passage?.isFollowed
  const relations = useSelector((state: RootState) => state.user.bible.relations)
  const relatedVerses = getRelatedVerses(relations, 'study')
  const passageStudies = isFollowed
    ? studies.filter(study =>
        [...getStudyVerses(study.content), ...(relatedVerses.get(study.id) ?? [])].some(
          ({ verseKeys, version }) => isInReadPassage(passage, verseKeys, version)
        )
      )
    : studies
  const matchingStudies = passageStudies.filter(study => {
    if (selectedChip && !study.tags?.[selectedChip.id]) return false
    if (queryState.publication === 'published') return study.published === true
    if (queryState.publication === 'draft') return study.published !== true
    return true
  })
  const filteredStudies = queryEntityList(
    matchingStudies.map(study => ({
      ...study,
      title: study.title || t('Étude sans titre'),
      description: study.searchDescription,
      date: Number(study.modified_at || 0),
      createdAt: Number(study.created_at || 0),
    })),
    queryState
  )
  return (
    <FormSheetScreen className="bg-canvas" isFormSheet={isFormSheet}>
      <Box className="overflow-hidden border-continuous flex-[1] bg-canvas">
        <FiltersHeader
          title={t('Études')}
          hasBackButton={showBackButton}
          onReset={() => setQueryState(defaultStudiesListQueryState)}
          filters={[
            ...queryFilters.filters,
            {
              key: 'tags',
              searchable: true,
              showCheckbox: true,
              options: [
                {
                  key: 'all',
                  label: t('Tous'),
                  selected: !queryState.tagId,
                  onSelect: () => setQueryState(state => ({ ...state, tagId: null })),
                },
                ...Object.values(tags ?? {})
                  .filter(tag => tag && typeof tag.name === 'string' && typeof tag.id === 'string')
                  .map(tag => ({
                    key: tag.id,
                    label: tag.name,
                    selected: queryState.tagId === tag.id,
                    onSelect: () => setQueryState(state => ({ ...state, tagId: tag.id })),
                  })),
              ],
              icon: 'tag',
              label: t('Tags'),
              value: selectedChip?.name || t('Tous'),
              active: Boolean(queryState.tagId),
              onPress: openTagsModal,
            },
            {
              key: 'publication',
              options: Object.entries(publicationLabels).map(([value, label]) => ({
                key: value,
                label,
                selected: queryState.publication === value,
                onSelect: () =>
                  setQueryState(state => ({
                    ...state,
                    publication: value as StudiesListQueryState['publication'],
                  })),
              })),
              icon: 'send',
              label: t('Publication'),
              value: publicationLabels[queryState.publication],
              active: queryState.publication !== 'all',
              onPress: () => publicationModalRef.current?.present(),
            },
          ]}
        />
        {queryFilters.modals}
        <ChoiceFilterModal
          ref={publicationModalRef}
          title={t('Publication')}
          selectedValue={queryState.publication}
          options={Object.entries(publicationLabels).map(([value, label]) => ({
            value: value as StudiesListQueryState['publication'],
            label,
          }))}
          onSelect={publication => {
            setQueryState(state => ({ ...state, publication }))
            publicationModalRef.current?.dismiss()
          }}
        />
        <ReadPassageList passage={passage} showAllLabel={t('passageList.allStudies')}>
          {filteredStudies.length ? (
            <FlatList
              key={columns}
              onLayout={event => setListWidth(event.nativeEvent.layout.width)}
              numColumns={columns}
              data={filteredStudies}
              contentContainerStyle={[
                pageContentStyle,
                // With the cards' margins: a 20 gutter on the sides, 12 between two cards.
                { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 100 + bottomInset },
              ]}
              keyExtractor={item => item.id}
              renderItem={({ item }) => {
                const endpoint = createStudyEndpoint(item.id, item.title)
                return (
                  <StudyDraggable
                    item={{
                      payload: createStudyEntityEmbedPayload({ endpoint, title: item.title }),
                    }}
                  >
                    <StudyItem
                      study={item}
                      columns={columns}
                      setStudySettings={openStudySettings}
                      onPress={onStudyPress}
                      relationCount={relationCountsByEndpoint[endpointIdentity(endpoint)] || 0}
                      onRelationPress={() => {
                        openEntityRelations(endpoint)
                      }}
                    />
                  </StudyDraggable>
                )
              }}
            />
          ) : (
            <Empty
              icon={require('~assets/images/empty-state-icons/study.svg')}
              message={
                studies.length
                  ? queryState.query.trim()
                    ? t('Aucun résultat trouvé pour "{{query}}"', { query: queryState.query })
                    : isFollowed && !passageStudies.length
                      ? t('passageList.noStudies', { passage: passage.label })
                      : t('entityList.noFilterMatch')
                  : t('Aucune étude...')
              }
            >
              {isFollowed && studies.length > 0 && (
                <ShowAllButton label={t('passageList.allStudies')} onPress={passage.toggle} />
              )}
            </Empty>
          )}
        </ReadPassageList>
        {isLogged && (
          <FabButton
            accessibilityLabel={t('accessibility.newStudy')}
            icon="plus"
            onPress={() => {
              const studyUuid = generateUUID()
              setPendingStudyId(studyUuid)
              dispatch(
                updateStudy({
                  id: studyUuid,
                  title: t('Document sans titre'),
                  content: null,
                  created_at: Date.now(),
                  modified_at: Date.now(),
                })
              )
            }}
          />
        )}
        <StudySettingsModal
          ref={studySettingsModalRef}
          studyId={studySettingsId}
          onClosed={() => setStudySettingsId(false)}
          openRenameModal={openRenameModal}
        />
        <RenameModal
          sheetRef={renameModalRef}
          title={t("Renommer l'étude")}
          placeholder={t("Nom de l'étude")}
          initialValue={studyToRename?.title}
          onSave={value => {
            if (studyToRename) {
              dispatch(updateStudy({ id: studyToRename.id, title: value, modified_at: Date.now() }))
            }
          }}
        />
      </Box>
    </FormSheetScreen>
  )
}

export default StudiesScreen
