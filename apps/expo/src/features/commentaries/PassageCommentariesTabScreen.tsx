import { useEffect, useEffectEvent, useRef } from 'react'
import { useQueries } from '@tanstack/react-query'
import { useAtom } from 'jotai/react'
import type { PrimitiveAtom } from 'jotai/vanilla'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'
import countLsgChapters from '~assets/bible_versions/countLsgChapters'
import CommentIcon from '~common/CommentIcon'
import Empty from '~common/Empty'
import Loading from '~common/Loading'
import type { SheetRef } from '~common/sheet'
import Box from '~common/ui/Box'
import { pageContentStyle } from '~common/ui/PageContent'
import ScrollView from '~common/ui/ScrollView'
import { STUDY_CARD_INSET, StudyRowsCard } from '~common/ui/StudySection'
import { useBottomBarHeightInTab } from '~features/app-switcher/context/TabContext'
import { usePageEndRoom } from '~features/app-switcher/usePageEndRoom'
import ResourceUnavailableView from '~features/resources/ResourceUnavailableView'
import { commentaryCollectionContext } from '~features/study-assistant/resourceContext'
import { useAssistantResourceContext } from '~features/study-assistant/useAssistantResourceContext'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { resourceFailureFromAccessError } from '~features/resources/resourceFailure'
import { staticResourceQueryOptions } from '~helpers/queryOptions'
import verseToReference from '~helpers/verseToReference'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import type { RootState } from '~redux/modules/reducer'
import type { CommentaryTab } from '~state/tabs'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import CommentariesHeader from './CommentariesHeader'
import CommentaryAvatar from './CommentaryAvatar'
import CommentaryManageButton from './CommentaryManageButton'
import CommentaryPassageChip from './CommentaryPassageChip'
import { getCommentaryStudyItem } from './commentaryQuoteSource'
import CommentarySectionRow, { formatCommentarySectionRange } from './CommentarySectionRow'
import CommentarySelectorSheet from './CommentarySelectorSheet'
import { collectPassageCommentaries, getPassageCommentaryChapters } from './passageCommentaries'

const COLUMN_WIDTH = 600
const AVATAR_SIZE = 32

/** The commentaries of a whole chapter, or of several of its verses, in the order of the text. */
export default function PassageCommentariesTabScreen({
  commentaryAtom,
}: {
  commentaryAtom: PrimitiveAtom<CommentaryTab>
}) {
  const { t } = useTranslation()
  const [tab, setTab] = useAtom(commentaryAtom)
  const resources = useResourceAccess()
  const pushRouteOnce = usePushRouteOnce()
  const defaultVersion = useDefaultBibleVersion()
  const { bottomBarHeight } = useBottomBarHeightInTab()
  const endRoom = usePageEndRoom(32)
  const selectorRef = useRef<SheetRef>(null)
  const projectionIds = useSelector(
    (state: RootState) => state.user.bible.settings.commentarySelection
  )

  const { verse, verses: verseKeys = [], version = defaultVersion } = tab.data
  const [book, chapter] = verse.split('-').map(Number)
  const reader = { version, book, chapter }
  const title = verseKeys.length
    ? verseToReference([...verseKeys])
    : verseToReference({ bookNum: book, chapterNum: chapter })

  useAssistantResourceContext(
    `tab:${tab.id}`,
    commentaryCollectionContext(verse, projectionIds, verseKeys)
  )

  const chapters = getPassageCommentaryChapters(reader, projectionIds)
  const queries = useQueries({
    queries: chapters.map(item => ({
      queryKey: ['commentary-resource-chapter', item.projectionId, book, item.chapter],
      queryFn: () =>
        resources.commentary.loadResourceChapter({
          resourceId: item.resourceId,
          language: item.language,
          book,
          chapter: item.chapter,
        }),
      networkMode: 'always' as const,
      retry: false,
      ...staticResourceQueryOptions,
    })),
  })
  const isPending = queries.some(query => query.isPending)
  const failed = queries.filter(query => query.isError)
  const sections = collectPassageCommentaries({
    reader,
    verses: verseKeys.map(key => Number(key.split('-')[2])),
    chapterVerseCount: countLsgChapters[`${book}-${chapter}`],
    chapters: chapters.flatMap((item, index) => {
      const loaded = queries[index].data
      return loaded ? [{ ...item, sections: loaded.sections }] : []
    }),
  })

  const updateTitle = useEffectEvent((next: string) => {
    if (tab.title !== next) setTab(current => ({ ...current, title: next }))
  })
  useEffect(() => updateTitle(title), [title])

  return (
    <Box className="flex-[1] bg-canvas">
      <CommentariesHeader
        title={title}
        hasBackButton={tab.hasBackButton}
        data={tab.data}
        selectorRef={selectorRef}
      />
      <ScrollView
        // Another passage is read from its beginning.
        key={title}
        backgroundColor="canvas"
        contentContainerStyle={{
          ...pageContentStyle,
          maxWidth: COLUMN_WIDTH,
          paddingHorizontal: 18,
          paddingBottom: endRoom + bottomBarHeight,
        }}
      >
        <Box className="flex-row items-center justify-between min-h-[44px] mb-[8px]">
          {verseKeys.length ? <CommentaryPassageChip tabId={tab.id} label={title} /> : <Box />}
          <CommentaryManageButton onPress={() => selectorRef.current?.present()} />
        </Box>
        {failed.length > 0 && (
          <Box className="mb-[16px]">
            <ResourceUnavailableView
              title={t('resource.commentaries.temporarilyUnavailable')}
              failure={resourceFailureFromAccessError(failed[0].error)}
              size="small"
              onRetry={() => failed.forEach(query => void query.refetch())}
            />
          </Box>
        )}
        {sections.length > 0 ? (
          <StudyRowsCard inset={STUDY_CARD_INSET + AVATAR_SIZE + 12}>
            {sections.map(section => (
              <CommentarySectionRow
                key={`${section.projectionId}:${section.chapter}:${section.id}`}
                avatar={
                  <CommentaryAvatar
                    resourceCode={`${section.entry.publicationId}:${section.language}`}
                    author={section.entry.author}
                    fallback={section.entry.shortName}
                    size={AVATAR_SIZE}
                  />
                }
                source={section.entry.shortName}
                rangeLabel={formatCommentarySectionRange(
                  t,
                  section.rangeStartVerse,
                  section.rangeEndVerse,
                  t('commentaries.resource.introduction')
                )}
                preview={section.preview}
                studyItem={getCommentaryStudyItem({
                  entry: section.entry,
                  language: section.language,
                  book,
                  chapter: section.chapter,
                  section,
                  version,
                  passage: {
                    book,
                    chapter,
                    startVerse: section.rangeStartVerse,
                    endVerse: section.rangeEndVerse,
                  },
                })}
                onPress={() =>
                  pushRouteOnce({
                    pathname: '/commentary-entry',
                    params: {
                      projectionId: section.projectionId,
                      book: String(book),
                      chapter: String(section.chapter),
                      sectionId: section.id,
                    },
                  })
                }
              />
            ))}
          </StudyRowsCard>
        ) : null}
        {isPending ? (
          <Box className="h-[100px] items-center justify-center">
            <Loading />
          </Box>
        ) : sections.length === 0 && failed.length === 0 ? (
          <Empty
            iconElement={<CommentIcon size={36} />}
            message={t(
              projectionIds.length === 0
                ? 'commentaries.selector.noneSelected'
                : verseKeys.length
                  ? 'commentaries.resource.emptyVerses'
                  : 'commentaries.resource.emptyChapter',
              { count: verseKeys.length }
            )}
          />
        ) : null}
      </ScrollView>
      <CommentarySelectorSheet sheetRef={selectorRef} />
    </Box>
  )
}
