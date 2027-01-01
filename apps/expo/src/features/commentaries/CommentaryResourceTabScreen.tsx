import SplitColumns from '~common/ui/SplitColumns'
import { SPLIT_SIDE_WIDTH, splitPageWidth } from '~common/ui/widePage'
import WidePageFrame from '~common/ui/WidePageFrame'
import { useWidePage } from '~common/ui/useWidePage'
import { StudyRowsCard } from '~common/ui/StudySection'
import CommentarySectionRow, { formatCommentarySectionRange } from './CommentarySectionRow'
import { useAssistantResourceContext } from '~features/study-assistant/useAssistantResourceContext'
import { commentaryContext } from '~features/study-assistant/resourceContext'
import CommentIcon from '~common/CommentIcon'
import { useQuery } from '@tanstack/react-query'
import { produce } from 'immer'
import { useAtom, useAtomValue } from 'jotai/react'
import { atom, type PrimitiveAtom } from 'jotai/vanilla'
import React, { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import countLsgChapters from '~assets/bible_versions/countLsgChapters'
import Empty from '~common/Empty'
import Header from '~common/Header'
import Loading from '~common/Loading'
import ScrollView from '~common/ui/ScrollView'
import Box, { TouchableBox, usePageBottomInset } from '~common/ui/Box'
import { usePageEndRoom } from '~features/app-switcher/usePageEndRoom'
import FormSheetScreen from '~common/ui/FormSheetScreen'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { useBookAndVersionSelector } from '~features/bible/BookSelectorSheet/BookSelectorSheetProvider'
import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import type { CommentaryResourceSection } from '~features/resources/commentaryAccess'
import {
  bibleVersesInResource,
  commentaryResourceKey,
  resourceRangeInReaderChapter,
} from '~features/resources/resourceNumbering'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { resourceFailureFromAccessError } from '~features/resources/resourceFailure'
import { getBook } from '~helpers/bibleBookCatalog'
import verseToReference from '~helpers/verseToReference'
import { getCommentaryBookLabel } from './commentaryBookLabel'
import { resourceQueryKeys } from '~helpers/resourceQueryKeys'
import { staticResourceQueryOptions } from '~helpers/queryOptions'
import {
  activeGroupAtom,
  leadPlaceAtom,
  getDefaultBibleTab,
  type CommentaryResourceTab,
  useBibleTabActions,
} from '~state/tabs'
import { getTabChain } from '~state/tabFollowing'
import { openCommentaryBookSelector } from './commentaryBookSelector'
import CommentarySectionCard from './CommentarySectionCard'
import CommentaryResourceHeaderActions from './CommentaryResourceHeaderActions'
import { getCommentaryShare } from './shareCommentary'
import { activeBibleTabVersionAtom } from '~state/tabs'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import CommentaryRoomIntro from './CommentaryRoomIntro'
import {
  getCommentarySectionsForVerses,
  getCoveredCommentaryLocation,
} from './commentaryResourceNavigation'
import { getCommentaryStudyItem } from './commentaryQuoteSource'
import CommentaryPassageChip from './CommentaryPassageChip'
import { useIsLaidBesideText } from './useIsLaidBesideText'
import {
  formatCommentaryResourceTabTitle,
  parseCommentaryResourceParams,
} from './commentaryResourceParams'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { useRecordHistory } from '~features/history/useRecordHistory'
import { getCommentaryResourceHistoryEntry } from './commentaryResourceHistory'
const formatRange = (start: number, end: number) => (start === end ? `${start}` : `${start}–${end}`)

const CommentaryResourceTabScreen = ({
  commentaryAtom,
}: {
  commentaryAtom: PrimitiveAtom<CommentaryResourceTab>
}) => {
  const pushRouteOnce = usePushRouteOnce()
  const [tab, setTab] = useAtom(commentaryAtom)
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const bottomInset = usePageBottomInset()
  const endRoom = usePageEndRoom(32)
  const parsed = parseCommentaryResourceParams({
    projectionId: tab.data?.projectionId,
    book: String(tab.data?.book ?? ''),
    chapter: String(tab.data?.chapter ?? ''),
  })
  const selectSection = (sectionId: string) => {
    setTab(
      produce(draft => {
        draft.data.sectionId = sectionId
      })
    )
    scrollRef.current?.scrollTo({ y: 0, animated: true })
  }
  const resources = useResourceAccess()
  const { t } = useTranslation()
  const measured = useWidePage()
  const { openBookSelector } = useBookAndVersionSelector()
  const [selectorAtom] = React.useState(() => {
    const initial = getDefaultBibleTab()
    const selectedBook = getBook(parsed?.book ?? 1) ?? getBook(1)!
    initial.data.selectedBook = selectedBook
    initial.data.selectedChapter = parsed?.chapter ?? 1
    initial.data.selectedVerse = 1
    initial.data.temp = {
      selectedBook,
      selectedChapter: parsed?.chapter ?? 1,
      selectedVerse: 1,
    }
    return atom(initial)
  })
  const selectorTab = useAtomValue(selectorAtom)
  const selectorActions = useBibleTabActions(selectorAtom)

  // Following a Bible text beside it, the Tab changes chapter from outside: the selector joins it.
  const [isFollowingAtom] = React.useState(() =>
    atom(get => getTabChain(get(activeGroupAtom), get(commentaryAtom).id) === 'on')
  )
  const isFollowing = useAtomValue(isFollowingAtom)
  const isBesideText = useIsLaidBesideText(tab.id)
  const readPlace = useAtomValue(leadPlaceAtom)
  const readingVersion = useAtomValue(activeBibleTabVersionAtom)
  const defaultVersion = useDefaultBibleVersion()
  const location = parsed && `${parsed.book}-${parsed.chapter}`
  const lastLocation = React.useRef(location)

  useEffect(() => {
    if (!parsed) return
    const hasMoved = lastLocation.current !== location
    lastLocation.current = location
    const movedBook = hasMoved ? getBook(parsed.book) : undefined
    if (movedBook) {
      selectorActions.setSelectedBook(movedBook)
      selectorActions.setSelectedChapter(parsed.chapter)
      selectorActions.setTempSelectedBook(movedBook)
      selectorActions.setTempSelectedChapter(parsed.chapter)
      return
    }
    const nextBook = selectorTab.data.selectedBook.Numero
    const nextChapter = selectorTab.data.selectedChapter
    if (nextBook === parsed.book && nextChapter === parsed.chapter) return
    setTab(
      produce(draft => {
        draft.data.book = nextBook
        draft.data.chapter = nextChapter
        draft.data.sectionId = undefined
        delete draft.data.verseKeys
        delete draft.data.version
      })
    )
  }, [
    parsed,
    location,
    selectorActions,
    selectorTab.data.selectedBook.Numero,
    selectorTab.data.selectedChapter,
    setTab,
  ])

  const query = useQuery({
    queryKey: [
      'commentary-resource-chapter',
      parsed?.projection.projectionId,
      parsed?.book,
      parsed?.chapter,
    ],
    queryFn: () =>
      resources.commentary.loadResourceChapter({
        resourceId: parsed!.projection.resourceId,
        language: parsed!.projection.language,
        book: parsed!.book,
        chapter: parsed!.chapter,
      }),
    enabled: Boolean(parsed),
    networkMode: 'always',
    retry: false,
    ...staticResourceQueryOptions,
  })
  const { verseKeys } = tab.data
  const version = tab.data.version ?? (isFollowing ? readPlace?.version : undefined)
  const resource = commentaryResourceKey(parsed?.projection.resourceId ?? '')
  const verses = verseKeys && (bibleVersesInResource(verseKeys, version, resource)?.verses ?? [])
  // Only what bears on the verses selected: its text when there is one section, else their list.
  const verseSections =
    verses && query.data
      ? getCommentarySectionsForVerses(
          query.data.sections,
          verses,
          countLsgChapters[`${tab.data.book}-${tab.data.chapter}`]
        )
      : undefined
  const sectionId =
    tab.data.sectionId ?? (verseSections?.length === 1 ? verseSections[0].id : undefined)
  const section = sectionId
    ? query.data?.sections.find(candidate => candidate.id === sectionId)
    : undefined
  useAssistantResourceContext(`tab:${tab.id}`, commentaryContext(tab.data, section))
  useRecordHistory(getCommentaryResourceHistoryEntry(parsed, sectionId, section))
  const titleBookLabel = parsed ? getCommentaryBookLabel(parsed.book) : undefined
  const desiredTabTitle =
    parsed && titleBookLabel
      ? formatCommentaryResourceTabTitle({
          shortName: parsed.entry.shortName,
          bookLabel: titleBookLabel,
          chapter: parsed.chapter,
          range: section
            ? { start: section.rangeStartVerse, end: section.rangeEndVerse }
            : undefined,
        })
      : undefined

  useEffect(() => {
    if (!desiredTabTitle || tab.title === desiredTabTitle) return
    setTab(
      produce(draft => {
        draft.title = desiredTabTitle
      })
    )
  }, [desiredTabTitle, setTab, tab.title])

  const coverageQuery = useQuery({
    queryKey: resourceQueryKeys.commentaryCoverage(
      parsed?.projection.resourceId ?? '',
      parsed?.projection.language ?? ''
    ),
    queryFn: () =>
      resources.commentary.loadResourceCoverage({
        resourceId: parsed!.projection.resourceId,
        language: parsed!.projection.language,
      }),
    enabled: Boolean(parsed),
    networkMode: 'always',
    retry: false,
    ...staticResourceQueryOptions,
  })

  useEffect(() => {
    // Beside a text it follows, a chapter without commentary says so.
    if (!parsed || !coverageQuery.data || isFollowing) return
    const location = getCoveredCommentaryLocation(coverageQuery.data, parsed)
    if (!location || (location.book === parsed.book && location.chapter === parsed.chapter)) return
    const selectedBook = getBook(location.book)
    if (!selectedBook) return
    selectorActions.setSelectedBook(selectedBook)
    selectorActions.setSelectedChapter(location.chapter)
    selectorActions.setTempSelectedBook(selectedBook)
    selectorActions.setTempSelectedChapter(location.chapter)
  }, [coverageQuery.data, isFollowing, parsed, selectorActions])

  if (!parsed) {
    return (
      <FormSheetScreen className="bg-canvas" isFormSheet={false}>
        <Box className="overflow-hidden border-continuous flex-[1] bg-canvas">
          <Header title={t('Commentaires')} />
          <ResourceUnavailableView
            title={t('commentaries.resource.invalid')}
            failure={{ cause: 'not-found', recoveries: [] }}
          />
        </Box>
      </FormSheetScreen>
    )
  }

  const { entry, projection, book, chapter } = parsed
  if (
    isFollowing &&
    coverageQuery.data &&
    !coverageQuery.data.chaptersByBook[book]?.includes(chapter)
  ) {
    return (
      <FormSheetScreen className="bg-canvas" isFormSheet={false}>
        <Box className="overflow-hidden border-continuous flex-[1] bg-canvas">
          <Header title={entry.author} subTitle={`${getCommentaryBookLabel(book)} ${chapter}`} />
          <Empty
            iconElement={<CommentIcon size={36} />}
            message={t('commentaries.resource.emptyChapter')}
          />
        </Box>
      </FormSheetScreen>
    )
  }
  const listed = verseSections ?? query.data?.sections ?? []
  // On selected verses, the arrows stay among the sections that bear on them.
  const sectionIndex = listed.findIndex(candidate => candidate.id === sectionId)
  const previousSection = sectionIndex > 0 ? listed[sectionIndex - 1] : undefined
  const nextSection = sectionIndex >= 0 ? listed[sectionIndex + 1] : undefined
  const bookLabel = getCommentaryBookLabel(book)
  const selectedPassage = verseKeys?.length ? verseToReference([...verseKeys]) : undefined
  const reader = { version, book, chapter: Number(verseKeys?.[0]?.split('-')[1] ?? chapter) }
  // Beside a text, its verses are named as in that text (Psalm 51:3 there, 51:1 here).
  const getRange = ({ rangeStartVerse: start, rangeEndVerse: end }: CommentaryResourceSection) => {
    const read =
      end > 0 ? resourceRangeInReaderChapter(reader, resource, chapter, { start, end }) : undefined
    return read ? { chapter: reader.chapter, ...read } : { chapter, start, end }
  }
  const range = section && getRange(section)
  const passage = range
    ? `${bookLabel} ${range.chapter}:${formatRange(range.start, range.end)}`
    : undefined
  // Beside a text the commentary is gone through in its own Tab, which has a way back.
  const openSection = (id: string) =>
    isBesideText
      ? selectSection(id)
      : pushRouteOnce({
          pathname: '/commentary-entry',
          params: {
            projectionId: tab.data.projectionId,
            book: String(tab.data.book),
            chapter: String(tab.data.chapter),
            sectionId: id,
          },
        })
  // On the verses selected the reader goes straight to what is said of them.
  const intro = selectedPassage ? null : (
    <CommentaryRoomIntro entry={entry} language={projection.language} />
  )
  const chapterRow = (
    <Box className="overflow-hidden border-continuous flex-row items-center justify-between mx-[-18px] px-[18px] py-[8px] bg-canvas z-[10]">
      {selectedPassage ? (
        <CommentaryPassageChip tabId={tab.id} label={selectedPassage} />
      ) : (
        <TouchableBox
          className="overflow-hidden border-continuous bg-surface rounded-full h-[32px] px-[12px] flex-row items-center"
          onPress={() => {
            openCommentaryBookSelector({
              openBookSelector,
              actions: selectorActions,
              data: selectorTab.data,
              coverage: coverageQuery.data,
            })
          }}
          accessibilityRole="button"
          accessibilityLabel={t('commentaries.resource.chooseChapter')}
        >
          <Text className="font-bold text-[14px]">
            {bookLabel} {chapter}
          </Text>
          <FeatherIcon name="chevron-down" size={14} color="grey" style={{ marginLeft: 6 }} />
        </TouchableBox>
      )}
      {query.data ? (
        <Text className="text-grey text-[13px]">
          {t('commentaries.resource.sectionCount', {
            count: listed.length,
          })}
        </Text>
      ) : null}
    </Box>
  )
  const quoted = {
    entry,
    language: projection.language,
    book,
    chapter,
    version: readingVersion ?? defaultVersion,
  }
  const sectionList = query.isPending ? (
    <Box className="overflow-hidden border-continuous py-[40px] items-center justify-center">
      <Loading />
    </Box>
  ) : query.isError ? (
    <ResourceUnavailableView
      title={t('commentaries.resource.unavailable')}
      failure={resourceFailureFromAccessError(query.error)}
      onRetry={() => void query.refetch()}
    />
  ) : listed.length === 0 ? (
    <Empty
      iconElement={<CommentIcon size={36} />}
      message={t(
        verses ? 'commentaries.resource.emptyVerses' : 'commentaries.resource.emptyChapter',
        { count: verseKeys?.length }
      )}
    />
  ) : (
    <Box className="overflow-hidden border-continuous mt-[16px]">
      <StudyRowsCard>
        {listed.map(candidate => (
          <CommentarySectionRow
            key={candidate.id}
            rangeLabel={formatCommentarySectionRange(
              t,
              getRange(candidate).start,
              getRange(candidate).end,
              t('commentaries.resource.introduction')
            )}
            preview={candidate.preview}
            studyItem={getCommentaryStudyItem({ ...quoted, section: candidate })}
            onPress={() => openSection(candidate.id)}
          />
        ))}
      </StudyRowsCard>
    </Box>
  )
  // Only the list of a chapter's sections takes two columns: a section is one reading column.
  const page = { ...measured, wide: measured.wide && !sectionId }
  return (
    <FormSheetScreen className="bg-canvas" isFormSheet={false}>
      <Box className="overflow-hidden border-continuous flex-[1] bg-canvas">
        <WidePageFrame page={page} width={splitPageWidth(600)}>
          <Header
            title={entry.author}
            subTitle={passage}
            rightComponent={
              section && passage ? (
                <Box className="overflow-hidden border-continuous mr-[4px]">
                  <CommentaryResourceHeaderActions
                    entry={entry}
                    projectionId={projection.projectionId}
                    language={projection.language}
                    book={book}
                    chapter={chapter}
                    sectionId={sectionId}
                    showAvatar={false}
                    canOpenInNewTab={false}
                    studyItem={getCommentaryStudyItem({ ...quoted, section })}
                    share={getCommentaryShare({
                      entry,
                      passage,
                      sections: [section],
                      location: { language: projection.language, book, chapter },
                    })}
                  />
                </Box>
              ) : undefined
            }
          />

          {sectionId ? (
            query.isPending ? (
              <Box className="overflow-hidden border-continuous flex-[1] items-center justify-center">
                <Loading />
              </Box>
            ) : query.isError ? (
              <ResourceUnavailableView
                title={t('commentaries.resource.unavailable')}
                failure={resourceFailureFromAccessError(query.error)}
                onRetry={() => void query.refetch()}
              />
            ) : !section ? (
              <ResourceUnavailableView
                title={t('commentaries.resource.sectionMissing')}
                failure={{ cause: 'not-found', recoveries: [] }}
              />
            ) : (
              <ScrollView
                ref={scrollRef}
                backgroundColor="canvas"
                contentContainerStyle={{
                  maxWidth: 600,
                  padding: 18,
                  paddingBottom: endRoom + bottomInset,
                }}
              >
                {isBesideText ? (
                  <Box className="mb-[14px]">
                    <CommentaryPassageChip
                      tabId={tab.id}
                      label={(!tab.data.sectionId && selectedPassage) || passage || ''}
                      // One of the sections on the verses selected: back to these first.
                      onClear={
                        tab.data.sectionId && verseSections && verseSections.length > 1
                          ? () =>
                              setTab(({ data: { sectionId: _, ...data }, ...rest }) => ({
                                ...rest,
                                data,
                              }))
                          : undefined
                      }
                    />
                  </Box>
                ) : null}
                <CommentarySectionCard
                  entry={entry}
                  language={projection.language}
                  book={book}
                  chapter={chapter}
                  section={section}
                  reference={isBesideText && section.rangeEndVerse > 0 ? passage : undefined}
                  onResourcePress={() =>
                    pushRouteOnce({
                      pathname: '/commentary-chapter',
                      params: {
                        projectionId: projection.projectionId,
                        book: String(book),
                        chapter: String(chapter),
                      },
                    })
                  }
                  onPrevious={previousSection ? () => selectSection(previousSection.id) : undefined}
                  onNext={nextSection ? () => selectSection(nextSection.id) : undefined}
                />
              </ScrollView>
            )
          ) : (
            <ScrollView
              // The chapter selector only sticks under the header while the page is one column.
              stickyHeaderIndices={page.wide ? [] : [selectedPassage ? 0 : 1]}
              backgroundColor="canvas"
              contentContainerStyle={{
                maxWidth: page.wide ? splitPageWidth(600) : 600,
                padding: 18,
                paddingBottom: endRoom + bottomInset,
              }}
            >
              {page.wide ? (
                <SplitColumns
                  height={page.height}
                  top={18}
                  startWidth={SPLIT_SIDE_WIDTH}
                  endMaxWidth={600}
                  start={
                    <>
                      {intro}
                      {chapterRow}
                    </>
                  }
                  end={sectionList}
                />
              ) : (
                intro
              )}
              {page.wide ? null : chapterRow}
              {page.wide ? null : sectionList}
            </ScrollView>
          )}
        </WidePageFrame>
      </Box>
    </FormSheetScreen>
  )
}

export default CommentaryResourceTabScreen
