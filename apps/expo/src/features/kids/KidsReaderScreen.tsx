// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import Box, { AnimatedBox } from '~common/ui/Box'
import { useScreenReaderEnabled } from '~helpers/useScreenReaderEnabled'
import { goBackOrHome } from '~navigation/goBackOrHome'

import KidsBook from './KidsBook'
import type { KidsCatalog, KidsStory } from './kidsCatalog'
import { coverPicture, KIDS_PATH, KIDS_READER_PATH, pagePicture } from './kidsConfig'
import KidsPageText from './KidsPageText'
import { useKidsProgress } from './kidsProgress'
import { useKidsSheet } from './KidsSheet'
import KidsWaiting from './KidsWaiting'
import { HEADER_BUTTON, useKidsHeader } from './useKidsHeader'
import { useStoryBars } from './useStoryBars'
import { KIDS } from './kidsTheme'
import {
  BigButton,
  KidsPicture,
  KidsText,
  Neighbour,
  People,
  RoundButton,
  StoryChips,
  StoryHeading,
  storyControls,
} from './KidsUi'
import { useKidsCatalog, useKidsStoryText } from './useKidsCatalog'

type StoryText = NonNullable<ReturnType<typeof useKidsStoryText>['data']>

const TEXT_MAX_WIDTH = 640

/** A story page by page on a phone held upright: the picture, then its words. */
const Pages = ({
  story,
  text,
  page,
  controls,
  onTap,
  onPage,
  onClose,
  onPath,
  before,
  after,
  onStory,
}: {
  story: KidsStory
  text: StoryText
  page: number
  controls: boolean
  onTap: () => void
  onPage: (page: number) => void
  onClose: () => void
  onPath: () => void
  before?: KidsStory
  after?: KidsStory
  onStory: (story: KidsStory) => void
}) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const header = useKidsHeader()
  const sheet = useKidsSheet()
  const { isRead } = useKidsProgress()
  // `start`: the page a new width opens on. It never follows the swipe: iOS would jump to it
  // under the finger, and stop between two pages.
  const [box, setBox] = useState({ width: 0, height: 0, start: page })
  const scroll = useRef<ScrollView>(null)
  const { width, height, start } = box
  // The browser takes no first place for a list: back from the book, it goes to the page read.
  useLayoutEffect(() => {
    if (width > 0) scroll.current?.scrollTo({ x: start * width, animated: false })
  }, [width, start])
  const picture = Math.min(width, height * 0.6)
  const neighbour = (Math.min(width - header.left - header.right, TEXT_MAX_WIDTH) - 44 - 16) / 2
  return (
    <View
      style={{ flex: 1, backgroundColor: KIDS.paper }}
      onLayout={({ nativeEvent: { layout } }) =>
        setBox(before => ({
          width: layout.width,
          height: layout.height,
          start: layout.width === before.width ? before.start : page,
        }))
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
          contentOffset={{ x: start * width, y: 0 }}
          scrollEventThrottle={32}
          onScroll={({ nativeEvent }) => {
            const next = Math.round(nativeEvent.contentOffset.x / width)
            if (next !== page) onPage(next)
          }}
        >
          {text.pages.map((words, index) => (
            <ScrollView
              key={index}
              style={{ width, height }}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior="never"
              contentContainerStyle={{ flexGrow: 1 }}
            >
              <Pressable
                accessible={false}
                onPress={onTap}
                style={{ flexGrow: 1, alignItems: 'center', paddingBottom: insets.bottom + 40 }}
              >
                <KidsPicture
                  uri={pagePicture(story.id, index + 1)}
                  // The picture tapped holds the first page's place until its own has come.
                  placeholder={
                    index === 0 || index + 1 === story.cover
                      ? { uri: coverPicture(story.id) }
                      : undefined
                  }
                  priority={Math.abs(index - page) < 2 ? 'high' : 'low'}
                  style={{ width, height: picture }}
                />
                <Box
                  className="pt-[20px] w-full"
                  style={{
                    maxWidth: TEXT_MAX_WIDTH,
                    paddingLeft: 22 + header.left,
                    paddingRight: 22 + header.right,
                  }}
                >
                  {index === 0 && <StoryHeading story={story} size={28} />}
                  <KidsPageText text={words} names={text.names} size={width > 600 ? 22 : 19} />
                  {index === 0 && width < 600 && (
                    <KidsText size={14} color={KIDS.soft} className="mt-[22px]">
                      {t('kids.turnPhone')}
                    </KidsText>
                  )}
                </Box>
              </Pressable>
            </ScrollView>
          ))}
          <ScrollView
            style={{ width, height }}
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="never"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <Pressable
              accessible={false}
              onPress={onTap}
              style={{
                flexGrow: 1,
                alignItems: 'center',
                paddingTop: header.bottom + 18,
                paddingLeft: header.left,
                paddingRight: header.right,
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
                <BigButton
                  label={t('kids.backToPath')}
                  onPress={onPath}
                  className="mt-[28px] mb-[32px]"
                />
                <Box className="flex-row justify-between">
                  <Neighbour
                    story={before}
                    read={!!before && isRead(before)}
                    size={neighbour}
                    onPress={onStory}
                  />
                  <Neighbour
                    after
                    story={after}
                    read={!!after && isRead(after)}
                    size={neighbour}
                    onPress={onStory}
                  />
                </Box>
              </Box>
            </Pressable>
          </ScrollView>
        </ScrollView>
      )}
      <AnimatedBox
        pointerEvents={controls ? 'box-none' : 'none'}
        style={[header.style, storyControls(controls)]}
      >
        <RoundButton icon="close" size={HEADER_BUTTON} label={t('kids.close')} onPress={onClose} />
        <Box
          accessible
          accessibilityLabel={t('kids.pageOf', {
            page: Math.min(page + 1, story.pages),
            total: story.pages,
          })}
          className="flex-1 flex-row gap-[4px] ml-[12px] px-[10px] py-[8px] rounded-[12px]"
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
      </AnimatedBox>
    </View>
  )
}

/** What an adult should know before reading one of the few hard stories aloud. */
const Warning = ({
  story,
  onRead,
  onClose,
}: {
  story: KidsStory
  onRead: () => void
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: KIDS.paper }}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: insets.top + 24,
        paddingBottom: insets.bottom + 24,
        paddingHorizontal: 22,
      }}
    >
      <Box className="w-full" style={{ maxWidth: 460 }}>
        <StoryHeading story={story} size={30} />
        <StoryChips story={story} />
        <Box
          className="rounded-[18px] px-[16px] py-[14px] mt-[18px]"
          style={{ backgroundColor: '#fde3d3' }}
        >
          <KidsText size={17}>
            <KidsText face="bold" size={17}>{`${t('kids.beforeReading')} `}</KidsText>
            {story.warning}
          </KidsText>
        </Box>
        <Box className="gap-[10px] mt-[22px]">
          <BigButton label={t('kids.readStory')} onPress={onRead} />
          <BigButton light label={t('kids.back')} onPress={onClose} />
        </Box>
      </Box>
    </ScrollView>
  )
}

const Reader = ({
  story,
  catalog,
  text,
  controls,
  onControls,
  opened,
}: {
  story: KidsStory
  catalog: KidsCatalog
  text: StoryText
  /** Whether the buttons show: a tap on the story calls them, and sends them back. */
  controls: boolean
  onControls: (shown: boolean) => void
  /** The story the reader first tapped. */
  opened: string
}) => {
  const router = useRouter()
  const window = useWindowDimensions()
  const { markRead } = useKidsProgress()
  const [page, setPage] = useState(0)
  const [box, setBox] = useState({ width: 0, height: 0 })

  const goToPage = (next: number) => {
    setPage(next)
    onControls(false)
    if (next >= story.pages) markRead(story)
  }
  // Held upright, the picture then its words; in landscape, a book lying open.
  const book = window.width > window.height
  const close = () => goBackOrHome(router)
  const toggle = () => onControls(!controls)
  const before = story.index > 0 ? catalog.stories[story.index - 1] : undefined
  const after = catalog.stories[story.index + 1]
  const toPath = () => router.dismissTo(KIDS_PATH)
  // The same page goes on with the other story, and still closes into the picture it came from.
  const toStory = (other: KidsStory) => router.setParams({ from: opened, id: other.id })

  if (!book)
    return (
      <Pages
        story={story}
        text={text}
        page={page}
        controls={controls}
        onTap={toggle}
        onPage={goToPage}
        onClose={close}
        onPath={toPath}
        before={before}
        after={after}
        onStory={toStory}
      />
    )
  return (
    <View
      style={{ flex: 1, backgroundColor: '#7a4a2a', overflow: 'hidden' }}
      onLayout={({ nativeEvent: { layout } }) =>
        setBox({ width: layout.width, height: layout.height })
      }
    >
      {box.width > box.height && (
        <KidsBook
          key={`${box.width}x${box.height}`}
          story={story}
          pages={text.pages}
          names={text.names}
          question={text.question}
          width={box.width}
          height={box.height}
          page={Math.min(page, story.pages)}
          controls={controls}
          onTap={toggle}
          onPage={goToPage}
          onClose={close}
          onPath={toPath}
          onNext={after && (() => toStory(after))}
        />
      )}
    </View>
  )
}

/** The story's picture where its first page will be, so the page has grown before its words come. */
const Opening = ({ story }: { story: KidsStory }) => (
  <View style={{ flex: 1, backgroundColor: KIDS.paper }}>
    <KidsPicture
      uri={coverPicture(story.id)}
      transition={0}
      style={{ width: '100%', aspectRatio: 1, maxHeight: '60%' }}
    />
  </View>
)

const KidsReaderScreen = () => {
  const router = useRouter()
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>()
  const catalog = useKidsCatalog()
  const story =
    catalog.data?.stories.find(candidate => candidate.id === id) ?? catalog.data?.stories[0]
  const text = useKidsStoryText(story)
  // The hard story an adult was told about, and chose to read.
  const [warned, setWarned] = useState<string>()
  const warning = !!story?.warning && warned !== story.id
  const [called, setCalled] = useState(false)
  // A screen reader keeps the buttons: it finds none it cannot see. (A browser never tells.)
  const screenReader = useScreenReaderEnabled() && Platform.OS !== 'web'
  const controls = called || screenReader
  // The story alone, without the status bar, which comes back as soon as the page starts to close.
  const here = usePathname() === KIDS_READER_PATH
  useStoryBars(here && !!story && !text.isError && !warning && !controls)
  if (story && !text.data && !text.isError) return <Opening story={story} />
  if (!catalog.data || !story || !text.data)
    return (
      <KidsWaiting
        failed={catalog.isError || text.isError}
        onRetry={() => (catalog.isError ? catalog.refetch() : text.refetch())}
      />
    )
  if (warning)
    return (
      <Warning
        story={story}
        onRead={() => setWarned(story.id)}
        onClose={() => goBackOrHome(router)}
      />
    )
  return (
    <Reader
      key={story.id}
      controls={controls}
      onControls={setCalled}
      story={story}
      catalog={catalog.data}
      text={text.data}
      opened={from ?? story.id}
    />
  )
}

export default KidsReaderScreen
