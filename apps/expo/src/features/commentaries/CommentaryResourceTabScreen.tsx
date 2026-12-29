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
import Empty from '~common/Empty'
import Header from '~common/Header'
import Loading from '~common/Loading'
import ScrollView from '~common/ui/ScrollView'
import Box, { TouchableBox, usePageBottomInset } from '~common/ui/Box'
import FormSheetScreen from '~common/ui/FormSheetScreen'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { useBookAndVersionSelector } from '~features/bible/BookSelectorSheet/BookSelectorSheetProvider'
import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { resourceFailureFromAccessError } from '~features/resources/resourceFailure'
import { getBook } from '~helpers/bibleBookCatalog'
import { getCommentaryBookLabel } from './commentaryBookLabel'
import { resourceQueryKeys } from '~helpers/resourceQueryKeys'
import { staticResourceQueryOptions } from '~helpers/queryOptions'
import {
  activeGroupAtom,
  getDefaultBibleTab,
  type CommentaryResourceTab,
  useBibleTabActions,
} from '~state/tabs'
import { getTabChain } from '~state/tabFollowing'
import { openCommentaryBookSelector } from './commentaryBookSelector'
import CommentarySectionCard from './CommentarySectionCard'
import CommentaryResourceHeaderActions from './CommentaryResourceHeaderActions'
import { getCommentaryShare } from './shareCommentary'
import CommentaryRoomIntro from './CommentaryRoomIntro'
import { getCoveredCommentaryLocation } from './commentaryResourceNavigation'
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
  const titleSection = tab.data.sectionId
    ? query.data?.sections.find(candidate => candidate.id === tab.data.sectionId)
    : undefined
  useAssistantResourceContext(`tab:${tab.id}`, commentaryContext(tab.data, titleSection))
  useRecordHistory(getCommentaryResourceHistoryEntry(parsed, tab.data.sectionId, titleSection))
  const titleBookLabel = parsed ? getCommentaryBookLabel(parsed.book) : undefined
  const desiredTabTitle =
    parsed && titleBookLabel
      ? formatCommentaryResourceTabTitle({
          shortName: parsed.entry.shortName,
          bookLabel: titleBookLabel,
          chapter: parsed.chapter,
          range: titleSection
            ? { start: titleSection.rangeStartVerse, end: titleSection.rangeEndVerse }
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
  const section = tab.data.sectionId
    ? query.data?.sections.find(candidate => candidate.id === tab.data.sectionId)
    : undefined
  const sectionIndex = tab.data.sectionId
    ? query.data?.sections.findIndex(candidate => candidate.id === tab.data.sectionId)
    : undefined
  const previousSection =
    sectionIndex !== undefined && sectionIndex > 0
      ? query.data?.sections[sectionIndex - 1]
      : undefined
  const nextSection =
    sectionIndex !== undefined && sectionIndex >= 0
      ? query.data?.sections[sectionIndex + 1]
      : undefined
  const bookLabel = getCommentaryBookLabel(book)
  const passage = section
    ? `${bookLabel} ${chapter}:${formatRange(section.rangeStartVerse, section.rangeEndVerse)}`
    : undefined
  // Only the list of a chapter's sections takes two columns: a section is one reading column.
  const page = { ...measured, wide: measured.wide && !tab.data.sectionId }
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
                    sectionId={tab.data.sectionId}
                    showAvatar={false}
                    canOpenInNewTab={false}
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

          {tab.data.sectionId ? (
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
                  paddingBottom: 32 + bottomInset,
                }}
              >
                <CommentarySectionCard
                  entry={entry}
                  language={projection.language}
                  book={book}
                  chapter={chapter}
                  section={section}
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
              stickyHeaderIndices={page.wide ? [] : [1]}
              backgroundColor="canvas"
              contentContainerStyle={{
                maxWidth: page.wide ? splitPageWidth(600) : 600,
                padding: 18,
                paddingBottom: 32 + bottomInset,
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
                      <CommentaryRoomIntro entry={entry} language={projection.language} />
                      <Box className="overflow-hidden border-continuous flex-row items-center justify-between mx-[-18px] px-[18px] py-[8px] bg-canvas z-[10]">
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
                          <FeatherIcon
                            name="chevron-down"
                            size={14}
                            color="grey"
                            style={{ marginLeft: 6 }}
                          />
                        </TouchableBox>
                        {query.data ? (
                          <Text className="text-grey text-[13px]">
                            {t('commentaries.resource.sectionCount', {
                              count: query.data.sections.length,
                            })}
                          </Text>
                        ) : null}
                      </Box>
                    </>
                  }
                  end={
                    <>
                      {query.isPending ? (
                        <Box className="overflow-hidden border-continuous py-[40px] items-center justify-center">
                          <Loading />
                        </Box>
                      ) : query.isError ? (
                        <ResourceUnavailableView
                          title={t('commentaries.resource.unavailable')}
                          failure={resourceFailureFromAccessError(query.error)}
                          onRetry={() => void query.refetch()}
                        />
                      ) : query.data.sections.length === 0 ? (
                        <Empty
                          iconElement={<CommentIcon size={36} />}
                          message={t('commentaries.resource.emptyChapter')}
                        />
                      ) : (
                        <Box className="overflow-hidden border-continuous mt-[16px]">
                          <StudyRowsCard>
                            {query.data.sections.map(candidate => (
                              <CommentarySectionRow
                                key={candidate.id}
                                rangeLabel={formatCommentarySectionRange(
                                  t,
                                  candidate.rangeStartVerse,
                                  candidate.rangeEndVerse
                                )}
                                preview={candidate.preview}
                                onPress={() =>
                                  pushRouteOnce({
                                    pathname: '/commentary-entry',
                                    params: {
                                      projectionId: tab.data.projectionId,
                                      book: String(tab.data.book),
                                      chapter: String(tab.data.chapter),
                                      sectionId: candidate.id,
                                    },
                                  })
                                }
                              />
                            ))}
                          </StudyRowsCard>
                        </Box>
                      )}
                    </>
                  }
                />
              ) : (
                <CommentaryRoomIntro entry={entry} language={projection.language} />
              )}
              {page.wide ? null : (
                <Box className="overflow-hidden border-continuous flex-row items-center justify-between mx-[-18px] px-[18px] py-[8px] bg-canvas z-[10]">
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
                    <FeatherIcon
                      name="chevron-down"
                      size={14}
                      color="grey"
                      style={{ marginLeft: 6 }}
                    />
                  </TouchableBox>
                  {query.data ? (
                    <Text className="text-grey text-[13px]">
                      {t('commentaries.resource.sectionCount', {
                        count: query.data.sections.length,
                      })}
                    </Text>
                  ) : null}
                </Box>
              )}
              {page.wide ? null : (
                <>
                  {query.isPending ? (
                    <Box className="overflow-hidden border-continuous py-[40px] items-center justify-center">
                      <Loading />
                    </Box>
                  ) : query.isError ? (
                    <ResourceUnavailableView
                      title={t('commentaries.resource.unavailable')}
                      failure={resourceFailureFromAccessError(query.error)}
                      onRetry={() => void query.refetch()}
                    />
                  ) : query.data.sections.length === 0 ? (
                    <Empty
                      iconElement={<CommentIcon size={36} />}
                      message={t('commentaries.resource.emptyChapter')}
                    />
                  ) : (
                    <Box className="overflow-hidden border-continuous mt-[16px]">
                      <StudyRowsCard>
                        {query.data.sections.map(candidate => (
                          <CommentarySectionRow
                            key={candidate.id}
                            rangeLabel={formatCommentarySectionRange(
                              t,
                              candidate.rangeStartVerse,
                              candidate.rangeEndVerse
                            )}
                            preview={candidate.preview}
                            onPress={() =>
                              pushRouteOnce({
                                pathname: '/commentary-entry',
                                params: {
                                  projectionId: tab.data.projectionId,
                                  book: String(tab.data.book),
                                  chapter: String(tab.data.chapter),
                                  sectionId: candidate.id,
                                },
                              })
                            }
                          />
                        ))}
                      </StudyRowsCard>
                    </Box>
                  )}
                </>
              )}
            </ScrollView>
          )}
        </WidePageFrame>
      </Box>
    </FormSheetScreen>
  )
}

export default CommentaryResourceTabScreen
