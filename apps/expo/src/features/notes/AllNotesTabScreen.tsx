import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { useAtom, useSetAtom } from 'jotai'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'

import Empty from '~common/Empty'
import FiltersHeader from '~common/FiltersHeader'
import { Tag } from '~common/types'
import Container from '~common/ui/Container'
import FlatList from '~common/ui/FlatList'
import { getNoteTitle } from '~helpers/getNoteTitle'
import { RootState } from '~redux/modules/reducer'
import { selectRelationCountsByEndpointIdentity } from '~redux/selectors/bible'
import { selectNoteListRows } from '~redux/selectors/notes'
import type { NoteListRow } from '~features/entityListQuery/noteListRows'
import { unifiedTagsModalAtom } from '~state/app'
import { endpointIdentity, type RelationEndpoint } from '~features/studyRelations/domain'
import { getRelatedVerses } from '~features/studyRelations/relatedVerses'
import { createNoteEndpoint } from '~features/studyRelations/endpoints'
import { useOpenEntityRelations } from '~features/studyRelations/useOpenEntityRelations'
import BibleNoteItem from '../bible/BibleNoteItem'
import ReadPassageList, { ShowAllButton } from '~features/app-switcher/ReadPassageList'
import { useReadPassage } from '~features/app-switcher/useReadPassage'
import { isInReadPassage } from '~state/readPassage'
import { useEntityListQueryFilters } from '~common/EntityListQueryFilters'
import { queryEntityList, type EntityListSort } from '~features/entityListQuery/entityListQuery'
import {
  defaultNotesListQueryState,
  notesListQueryAtom,
  shouldClearPersistedReferenceFilter,
} from '~state/entityListFilters'

type AllNotesTabScreenProps = {
  hasBackButton?: boolean
}

const AllNotesTabScreen = ({ hasBackButton }: AllNotesTabScreenProps) => {
  const { t } = useTranslation()
  const pushRouteOnce = usePushRouteOnce()

  const [queryState, setQueryState] = useAtom(notesListQueryAtom)

  const notes = useSelector((state: RootState) => selectNoteListRows(state, t('annotation')))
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
  const relationCountsByEndpoint = useSelector(selectRelationCountsByEndpointIdentity)
  const setUnifiedTagsModal = useSetAtom(unifiedTagsModalAtom)
  const openEntityRelations = useOpenEntityRelations()

  const openTagsModal = () => {
    setUnifiedTagsModal({
      mode: 'filter',
      selectedTag: selectedChip ?? undefined,
      onSelect: (tag?: Tag) => setQueryState(state => ({ ...state, tagId: tag?.id || null })),
    })
  }

  const openNoteDetail = (noteId: string) => {
    pushRouteOnce({ pathname: '/note', params: { noteId } })
  }

  const renderNote = ({ item }: { item: NoteListRow }) => {
    const endpoint: Extract<RelationEndpoint, { type: 'note' }> = createNoteEndpoint(
      item.noteId,
      getNoteTitle(item.note, item.reference)
    )

    return (
      <BibleNoteItem
        key={item.noteId}
        item={item}
        onPress={openNoteDetail}
        relationCount={relationCountsByEndpoint[endpointIdentity(endpoint)] || 0}
        onRelationPress={() => {
          openEntityRelations(endpoint)
        }}
      />
    )
  }

  const sortOptions = [
    { value: 'newest', label: t('entityList.sort.newest') },
    { value: 'oldest', label: t('entityList.sort.oldest') },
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
  const passage = useReadPassage()
  const isFollowed = !!passage?.isFollowed
  const relations = useSelector((state: RootState) => state.user.bible.relations)
  const relatedVerses = getRelatedVerses(relations, 'note')
  // A note marks the verse of its number in every Bible: no numbering is converted here either.
  const passageNotes = isFollowed
    ? notes.filter(({ noteId, verseKeys }) =>
        isInReadPassage(passage, [
          ...verseKeys,
          ...(relatedVerses.get(noteId) ?? []).flatMap(related => related.verseKeys),
        ])
      )
    : notes
  const taggedNotes = passageNotes.filter(s =>
    selectedChip ? Boolean(s.note.tags?.[selectedChip.id]) : true
  )
  const filteredNotes = queryEntityList(taggedNotes, queryState)
  return (
    <Container>
      <FiltersHeader
        title={t('Notes')}
        hasBackButton={hasBackButton}
        onReset={() => setQueryState(defaultNotesListQueryState)}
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
        ]}
      />
      {queryFilters.modals}
      <ReadPassageList passage={passage} showAllLabel={t('passageList.allNotes')} onPlainGround>
        {filteredNotes.length ? (
          <FlatList
            data={filteredNotes}
            renderItem={renderNote}
            keyExtractor={(item: NoteListRow) => item.noteId}
            style={{ paddingBottom: 30 }}
          />
        ) : (
          <Empty
            icon={require('~assets/images/empty-state-icons/note.svg')}
            message={
              notes.length
                ? queryState.query.trim()
                  ? t('Aucun résultat trouvé pour "{{query}}"', { query: queryState.query })
                  : isFollowed && !passageNotes.length
                    ? t('passageList.noNotes', { passage: passage.label })
                    : t('entityList.noFilterMatch')
                : t("Vous n'avez pas encore de notes...")
            }
          >
            {isFollowed && notes.length > 0 && (
              <ShowAllButton label={t('passageList.allNotes')} onPress={passage.toggle} />
            )}
          </Empty>
        )}
      </ReadPassageList>
    </Container>
  )
}

export default AllNotesTabScreen
