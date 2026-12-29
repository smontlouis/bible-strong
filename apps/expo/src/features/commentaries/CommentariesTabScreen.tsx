import SplitColumns from '~common/ui/SplitColumns'
import { useTopBarArea } from '~helpers/useTopBarArea'
import { SPLIT_SIDE_WIDTH, splitPageWidth } from '~common/ui/widePage'
import WidePageFrame from '~common/ui/WidePageFrame'
import { useWidePage } from '~common/ui/useWidePage'
import { useAssistantResourceContext } from '~features/study-assistant/useAssistantResourceContext'
import { commentaryCollectionContext } from '~features/study-assistant/resourceContext'
import CommentIcon from '~common/CommentIcon'
import { pageContentStyle } from '~common/ui/PageContent'
import { useQueries } from '@tanstack/react-query'
import { staticResourceQueryOptions } from '~helpers/queryOptions'
import MenuView from '~features/commentaries/CommentaryMenu'
import React, { useEffect, useEffectEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView } from 'react-native'
import Empty from '~common/Empty'
import Header from '~common/Header'
import Loading from '~common/Loading'
import Box from '~common/ui/Box'
import formatVerseContent from '~helpers/formatVerseContent'
import { verseStringToObject } from '~features/resources/useBibleVerses'
import { useTheme } from '~themes/ThemeProvider'
import { produce } from 'immer'
import { useAtom } from 'jotai/react'
import { PrimitiveAtom } from 'jotai/vanilla'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { FeatherIcon } from '~common/ui/Icon'
import { useOpenInNewTab } from '~features/app-switcher/utils/useOpenInNewTab'
import generateUUID from '~helpers/generateUUID'
import { Theme } from '~themes'
import { CommentaryTab } from '../../state/tabs'
import { useTabContext, useBottomBarHeightInTab } from '~features/app-switcher/context/TabContext'
import { useResourceAccess } from '~features/resources/resourceAccess'
import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import { resourceFailureFromAccessError } from '~features/resources/resourceFailure'
import CommentarySelectorSheet from './CommentarySelectorSheet'
import type { SheetRef } from '~common/sheet'
import CommentaryAvailabilityList from './CommentaryAvailabilityList'
import {
  buildReaderCommentaryVerseAvailability,
  getCommentaryChaptersForVerse,
} from './commentaryVerseAvailability'
import { useSelector } from 'react-redux'
import type { RootState } from '~redux/modules/reducer'
import useRetainedCommentaryContent from './useRetainedCommentaryContent'
import { useSheetFooterInset } from '~common/sheet'
import { getCommentaryScrollBottomInset } from './commentaryScrollInsets'
import { getCommentaryResourceRoute } from './commentaryResourceNavigation'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { useRecordHistory } from '~features/history/useRecordHistory'
import ResourceVerseContext, {
  useResourceVerseContext,
} from '~features/bible/resources/ResourceVerseContext'
/** Width of the column of a commentary. */
const COMMENTARY_COLUMN_WIDTH = 600

/**
 * The commentaries on a verse of a Bible: each commentary is read at the verse that stands for it
 * in its numbering, one chapter request for the commentaries that share a chapter.
 */
const useComments = (verse: string, version: string | undefined) => {
  const resources = useResourceAccess()
  const selectedProjectionIds = useSelector(
    (state: RootState) => state.user.bible.settings.commentarySelection
  )
  const [book, chapter, verseNumber] = verse.split('-').map(Number)
  const validVerse = [book, chapter, verseNumber].every(Number.isSafeInteger)
  const chapters = validVerse
    ? getCommentaryChaptersForVerse({ selectedProjectionIds, verse, version })
    : []
  const queries = useQueries({
    queries: chapters.map(group => ({
      queryKey: [
        'commentaries',
        book,
        group.chapter,
        group.items.map(item => item.projectionId).join(','),
      ],
      queryFn: () =>
        resources.commentary.loadChapter({
          book,
          chapter: group.chapter,
          resources: group.items.map(({ resourceId, language }) => ({ resourceId, language })),
        }),
      networkMode: 'always' as const,
      retry: false,
      ...staticResourceQueryOptions,
    })),
  })
  const failed = queries.find(query => query.isError)

  return {
    commentaryAvailability: buildReaderCommentaryVerseAvailability({
      selectedProjectionIds,
      verse,
      version,
      chapters: queries.flatMap((query, index) =>
        query.data
          ? [
              {
                chapter: chapters[index].chapter,
                commentsByVerse: query.data.commentsByVerse,
                unavailableResources: query.data.unavailableResources,
              },
            ]
          : []
      ),
    }),
    selectedResourceIds: selectedProjectionIds,
    error: failed?.error ?? null,
    isPending: queries.some(query => query.isPending && query.fetchStatus === 'fetching'),
    isError: Boolean(failed),
    retry: () => Promise.all(queries.map(query => query.refetch())),
  }
}

interface CommentariesScreenProps {
  hasHeader?: boolean
  commentaryAtom: PrimitiveAtom<CommentaryTab>
  preferredVersion?: string
  commentarySelectorRef?: React.RefObject<SheetRef | null>
}

const CommentariesTabScreen = ({
  hasHeader = true,
  commentaryAtom,
  preferredVersion,
  commentarySelectorRef: externalCommentarySelectorRef,
}: CommentariesScreenProps) => {
  const { t } = useTranslation()
  const page = useWidePage()
  const theme: Theme = useTheme()

  const [commentaryTab, setCommentaryTab] = useAtom(commentaryAtom)

  const openInNewTab = useOpenInNewTab()
  const pushRouteOnce = usePushRouteOnce()
  const localCommentarySelectorRef = React.useRef<SheetRef>(null)
  const commentarySelectorRef = externalCommentarySelectorRef ?? localCommentarySelectorRef

  const {
    hasBackButton,
    data: { verse, version: readerVersion },
  } = commentaryTab

  const setVerse = (v: string) =>
    setCommentaryTab(
      produce(draft => {
        draft.data.verse = v
      })
    )

  const setTitle = (title: string) =>
    setCommentaryTab(
      produce(draft => {
        draft.title = title
      })
    )

  // The verse belongs to the Bible it was opened from; the default one shows it otherwise.
  const verseContext = useResourceVerseContext(verse, preferredVersion ?? readerVersion)
  const { commentaryAvailability, selectedResourceIds, error, isPending, isError, retry } =
    useComments(verse, verseContext.requestedVersion)
  const { isInTab } = useTabContext()
  useAssistantResourceContext(
    isInTab ? `tab:${commentaryTab.id}` : 'panel',
    commentaryCollectionContext(verse, selectedResourceIds)
  )
  const verseFormatted = verseStringToObject([verse])
  // The verse resources sheet embeds this screen without its header: only a full screen is a visit.
  useRecordHistory(hasHeader && verseFormatted ? { type: 'commentary', verse } : null)

  const { title: requestedHeaderTitle } = verseFormatted
    ? formatVerseContent([verse])
    : { title: t('Chargement') }

  const requestedContent = {
    verse,
    headerTitle: requestedHeaderTitle,
    ...verseContext,
    commentaryAvailability,
    selectedResourceIds,
    error,
    isPending,
    isError,
    retryCommentaries: retry,
  }
  const displayedContent = useRetainedCommentaryContent(
    requestedContent,
    Boolean(verseContext.verseText) && !isPending
  )
  const [navigationDirection, setNavigationDirection] = React.useState<-1 | 1>(1)

  const updateVerse = (value: -1 | 1) => {
    const [b, c, v] = verse.split('-').map(Number)
    setNavigationDirection(value)
    setVerse(`${b}-${c}-${v + value}`)
  }

  const insets = useSafeAreaInsets()
  const topBar = useTopBarArea()
  const { bottomBarHeight } = useBottomBarHeightInTab()
  const sheetFooterInset = useSheetFooterInset()
  const scrollBottomInset = getCommentaryScrollBottomInset({
    bottomBarHeight,
    sheetFooterInset,
  })
  const updateTitle = useEffectEvent((title: string) => {
    setTitle(title)
  })
  useEffect(() => {
    updateTitle(displayedContent.headerTitle)
  }, [displayedContent.headerTitle])
  return (
    <WidePageFrame page={page} width={splitPageWidth(COMMENTARY_COLUMN_WIDTH)}>
      {hasHeader && (
        <Box className="bg-canvas" style={{ paddingTop: topBar.top }}>
          <Header
            hasBackButton={hasBackButton}
            title={displayedContent.headerTitle}
            windowTitle={t('Commentaires')}
            windowSubTitle={displayedContent.headerTitle}
            rightComponent={
              <MenuView
                tabActions
                actions={[
                  {
                    id: 'choose-commentaries',
                    title: t('commentaries.selector.title'),
                    image: 'checkmark.square',
                  },
                  {
                    id: 'open-tab',
                    title: t('tab.openInNewTab'),
                    image: 'arrow.up.forward.square',
                  },
                ]}
                onPressAction={({ nativeEvent }) => {
                  if (nativeEvent.event === 'choose-commentaries') {
                    commentarySelectorRef.current?.present()
                  }
                  if (nativeEvent.event === 'open-tab') {
                    openInNewTab({
                      id: `commentary-${generateUUID()}`,
                      title: t('tabs.new'),
                      isRemovable: true,
                      type: 'commentary',
                      data: {
                        verse,
                        version: verseContext.requestedVersion,
                      },
                    })
                  }
                }}
              >
                <Box className="overflow-hidden border-continuous flex-row items-center justify-center h-[54px] w-[54px]">
                  <FeatherIcon name="more-vertical" size={18} />
                </Box>
              </MenuView>
            }
          />
        </Box>
      )}

      <ScrollView
        style={{ backgroundColor: theme.colors.canvas }}
        contentContainerStyle={[
          pageContentStyle,
          {
            maxWidth: page.wide ? splitPageWidth(COMMENTARY_COLUMN_WIDTH) : COMMENTARY_COLUMN_WIDTH,
            paddingBottom: scrollBottomInset,
          },
        ]}
        scrollIndicatorInsets={{ right: 1 }}
      >
        {page.wide ? (
          <SplitColumns
            height={page.height}
            startWidth={SPLIT_SIDE_WIDTH}
            endMaxWidth={COMMENTARY_COLUMN_WIDTH}
            start={
              <ResourceVerseContext
                verse={displayedContent.verse}
                verseText={displayedContent.verseText}
                versesInCurrentChapter={displayedContent.versesInCurrentChapter}
                requestedVersion={displayedContent.requestedVersion}
                unavailableBibleVersion={displayedContent.unavailableBibleVersion}
                bibleTemporarilyUnavailable={displayedContent.bibleTemporarilyUnavailable}
                retryBible={displayedContent.retryBible}
                navigationDirection={navigationDirection}
                updateVerse={updateVerse}
              />
            }
            end={
              <>
                {displayedContent.isPending ? (
                  <Box className="overflow-hidden border-continuous h-[100px] items-center justify-center">
                    <Loading />
                  </Box>
                ) : displayedContent.isError ? (
                  <ResourceUnavailableView
                    title={t('resource.commentaries.temporarilyUnavailable')}
                    failure={resourceFailureFromAccessError(displayedContent.error)}
                    onRetry={() => void displayedContent.retryCommentaries()}
                  />
                ) : displayedContent.selectedResourceIds.length === 0 ? (
                  <Empty
                    iconElement={<CommentIcon size={36} />}
                    message={t('commentaries.selector.noneSelected')}
                  />
                ) : (
                  <>
                    <CommentaryAvailabilityList
                      items={displayedContent.commentaryAvailability}
                      headerTitle={displayedContent.headerTitle}
                      onManage={() => commentarySelectorRef.current?.present()}
                      onOpen={item => {
                        const [book, chapter, verseNumber] = displayedContent.verse
                          .split('-')
                          .map(Number)
                        // At the commentary's own verse, which its numbering may place elsewhere.
                        const route = getCommentaryResourceRoute(
                          item,
                          item.location ?? { book, chapter, verse: verseNumber }
                        )
                        if (route) pushRouteOnce(route)
                      }}
                    />
                  </>
                )}
              </>
            }
          />
        ) : (
          <>
            <ResourceVerseContext
              verse={displayedContent.verse}
              verseText={displayedContent.verseText}
              versesInCurrentChapter={displayedContent.versesInCurrentChapter}
              requestedVersion={displayedContent.requestedVersion}
              unavailableBibleVersion={displayedContent.unavailableBibleVersion}
              bibleTemporarilyUnavailable={displayedContent.bibleTemporarilyUnavailable}
              retryBible={displayedContent.retryBible}
              navigationDirection={navigationDirection}
              updateVerse={updateVerse}
            />
            {displayedContent.isPending ? (
              <Box className="overflow-hidden border-continuous h-[100px] items-center justify-center">
                <Loading />
              </Box>
            ) : displayedContent.isError ? (
              <ResourceUnavailableView
                title={t('resource.commentaries.temporarilyUnavailable')}
                failure={resourceFailureFromAccessError(displayedContent.error)}
                onRetry={() => void displayedContent.retryCommentaries()}
              />
            ) : displayedContent.selectedResourceIds.length === 0 ? (
              <Empty
                iconElement={<CommentIcon size={36} />}
                message={t('commentaries.selector.noneSelected')}
              />
            ) : (
              <>
                <CommentaryAvailabilityList
                  items={displayedContent.commentaryAvailability}
                  headerTitle={displayedContent.headerTitle}
                  onManage={() => commentarySelectorRef.current?.present()}
                  onOpen={item => {
                    const [book, chapter, verseNumber] = displayedContent.verse
                      .split('-')
                      .map(Number)
                    // At the commentary's own verse, which its numbering may place elsewhere.
                    const route = getCommentaryResourceRoute(
                      item,
                      item.location ?? { book, chapter, verse: verseNumber }
                    )
                    if (route) pushRouteOnce(route)
                  }}
                />
              </>
            )}
          </>
        )}
      </ScrollView>
      {!externalCommentarySelectorRef ? (
        <CommentarySelectorSheet sheetRef={localCommentarySelectorRef} />
      ) : null}
    </WidePageFrame>
  )
}

export default CommentariesTabScreen
