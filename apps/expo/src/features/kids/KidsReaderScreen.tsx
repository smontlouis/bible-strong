// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import Box from '~common/ui/Box'
import { goBackOrHome } from '~navigation/goBackOrHome'
import { useWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'

import KidsBook from './KidsBook'
import type { KidsCatalog, KidsStory } from './kidsCatalog'
import { coverPicture, KIDS_PATH, KIDS_STORY_PATH, pagePicture } from './kidsConfig'
import KidsPageText from './KidsPageText'
import { useKidsProgress } from './kidsProgress'
import { useKidsSheet } from './KidsSheet'
import KidsStage from './KidsStage'
import KidsWaiting from './KidsWaiting'
import { cardShadow, KIDS } from './kidsTheme'
import { BigButton, KidsIcon, KidsPicture, KidsText, People, RoundButton } from './KidsUi'
import { useKidsCatalog, useKidsStoryText } from './useKidsCatalog'

type StoryText = NonNullable<ReturnType<typeof useKidsStoryText>['data']>

const TEXT_MAX_WIDTH = 640

/** A story page by page on a phone held upright: the picture, then its words. */
const Pages = ({
  story,
  text,
  page,
  onPage,
  onClose,
  onOpenBook,
  onPath,
  onNext,
}: {
  story: KidsStory
  text: StoryText
  page: number
  onPage: (page: number) => void
  onClose: () => void
  onOpenBook: () => void
  onPath: () => void
  onNext?: () => void
}) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const headerInset = useWorkspaceHeaderInset()
  const sheet = useKidsSheet()
  const [box, setBox] = useState({ width: 0, height: 0 })
  const scroll = useRef<ScrollView>(null)
  const first = useRef(page)
  const { width, height } = box
  const picture = Math.min(width, height * 0.6)
  return (
    <View
      style={{ flex: 1, backgroundColor: KIDS.paper }}
      onLayout={({ nativeEvent: { layout } }) =>
        setBox({ width: layout.width, height: layout.height })
      }
    >
      {width > 0 && (
        <ScrollView
          // A new width places the pages again.
          key={width}
          ref={scroll}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: first.current * width, y: 0 }}
          scrollEventThrottle={32}
          onScroll={({ nativeEvent }) => {
            const next = Math.round(nativeEvent.contentOffset.x / width)
            if (next !== page) {
              first.current = next
              onPage(next)
            }
          }}
        >
          {text.pages.map((words, index) => (
            <ScrollView
              key={index}
              style={{ width, height }}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior="never"
              contentContainerStyle={{ alignItems: 'center', paddingBottom: insets.bottom + 40 }}
            >
              <KidsPicture
                uri={pagePicture(story.id, index + 1)}
                placeholder={
                  index + 1 === story.cover ? { uri: coverPicture(story.id) } : undefined
                }
                placeholderContentFit="cover"
                priority={Math.abs(index - page) < 2 ? 'high' : 'low'}
                style={{ width, height: picture }}
              />
              <Box className="px-[22px] pt-[20px] w-full" style={{ maxWidth: TEXT_MAX_WIDTH }}>
                <KidsPageText text={words} names={text.names} size={width > 600 ? 22 : 19} />
              </Box>
            </ScrollView>
          ))}
          <ScrollView
            style={{ width, height }}
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="never"
            contentContainerStyle={{
              alignItems: 'center',
              paddingTop: insets.top + 84,
              paddingBottom: insets.bottom + 40,
            }}
          >
            <Box className="px-[22px] w-full" style={{ maxWidth: TEXT_MAX_WIDTH }}>
              <KidsText face="heavy" size={31} className="mb-[8px]">
                {t('kids.talkAbout')}
              </KidsText>
              <KidsText size={19} line={1.55}>
                {text.question}
              </KidsText>
              {story.people.length > 0 && (
                <>
                  <KidsText face="heavy" size={20} className="mt-[26px] mb-[14px]">
                    {t('kids.whoDidYouMeet')}
                  </KidsText>
                  <People
                    people={story.people}
                    onPress={person => sheet.open({ type: 'person', person })}
                  />
                </>
              )}
              <Box className="gap-[10px] mt-[28px]">
                <BigButton label={t('kids.backToPath')} onPress={onPath} />
                {onNext && <BigButton light label={t('kids.nextStory')} onPress={onNext} />}
              </Box>
            </Box>
          </ScrollView>
        </ScrollView>
      )}
      <Box
        pointerEvents="box-none"
        className="absolute left-0 right-0 flex-row items-center px-[14px]"
        style={{ top: insets.top + 12, paddingLeft: Math.max(14, headerInset) }}
      >
        <RoundButton icon="close" label={t('kids.close')} onPress={onClose} />
        <Box
          accessible
          accessibilityLabel={t('kids.pageOf', {
            page: Math.min(page + 1, story.pages),
            total: story.pages,
          })}
          className="flex-1 flex-row gap-[4px] mx-[12px] px-[10px] py-[8px] rounded-[12px]"
          style={{ backgroundColor: 'rgba(44, 32, 22, 0.6)' }}
        >
          {text.pages.map((_, index) => (
            <Box
              key={index}
              className="flex-1 h-[5px] rounded-[3px]"
              style={{ backgroundColor: index <= page ? KIDS.white : 'rgba(255, 255, 255, 0.4)' }}
            />
          ))}
        </Box>
        <Pressable
          accessibilityRole="button"
          onPress={onOpenBook}
          className="h-[44px] rounded-[22px] flex-row items-center gap-[8px] pl-[11px] pr-[15px]"
          style={{ backgroundColor: KIDS.paper, boxShadow: cardShadow }}
        >
          <KidsIcon name="book" />
          <KidsText face="title" size={15}>
            {t('kids.book')}
          </KidsText>
        </Pressable>
      </Box>
    </View>
  )
}

const Reader = ({
  story,
  catalog,
  text,
  startsAsBook,
}: {
  story: KidsStory
  catalog: KidsCatalog
  text: StoryText
  startsAsBook: boolean
}) => {
  const router = useRouter()
  const window = useWindowDimensions()
  const { markRead } = useKidsProgress()
  const { setTurned } = useKidsSheet()
  const [page, setPage] = useState(0)
  const [asBook, setAsBook] = useState(startsAsBook)
  const landscape = window.width > window.height
  // Held in landscape, the story is a book; upright, the book lies across the screen.
  const book = asBook || landscape
  const turned = book && !landscape
  useEffect(() => {
    setTurned(turned)
    return () => setTurned(false)
  }, [turned, setTurned])

  const goToPage = (next: number) => {
    setPage(next)
    if (next >= story.pages) markRead(story)
  }
  const close = () => goBackOrHome(router)
  const following = catalog.stories[story.index + 1]
  const toPath = () => router.dismissTo(KIDS_PATH)
  const toNext = following
    ? () => router.dismissTo({ pathname: KIDS_STORY_PATH, params: { id: following.id } })
    : undefined

  if (!book)
    return (
      <Pages
        story={story}
        text={text}
        page={page}
        onPage={goToPage}
        onClose={close}
        onOpenBook={() => setAsBook(true)}
        onPath={toPath}
        onNext={toNext}
      />
    )
  return (
    <View style={{ flex: 1, backgroundColor: '#7a4a2a' }}>
      <KidsStage turned={turned}>
        {({ width, height }) => (
          <KidsBook
            key={`${width}x${height}`}
            story={story}
            pages={text.pages}
            names={text.names}
            question={text.question}
            width={width}
            height={height}
            turned={turned}
            page={Math.min(page, story.pages)}
            onPage={goToPage}
            onClose={landscape || startsAsBook ? close : () => setAsBook(false)}
            onPath={toPath}
          />
        )}
      </KidsStage>
    </View>
  )
}

const KidsReaderScreen = () => {
  const { id, book } = useLocalSearchParams<{ id?: string; book?: string }>()
  const catalog = useKidsCatalog()
  const story =
    catalog.data?.stories.find(candidate => candidate.id === id) ?? catalog.data?.stories[0]
  const text = useKidsStoryText(story)
  if (!catalog.data || !story || !text.data)
    return (
      <KidsWaiting
        failed={catalog.isError || text.isError}
        onRetry={() => (catalog.isError ? catalog.refetch() : text.refetch())}
      />
    )
  return (
    <Reader
      key={story.id}
      story={story}
      catalog={catalog.data}
      text={text.data}
      startsAsBook={book === '1'}
    />
  )
}

export default KidsReaderScreen
