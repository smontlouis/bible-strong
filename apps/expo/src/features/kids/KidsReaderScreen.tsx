// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import Box from '~common/ui/Box'
import { useScreenReaderEnabled } from '~helpers/useScreenReaderEnabled'
import { goBackOrHome } from '~navigation/goBackOrHome'

import KidsBook from './KidsBook'
import type { KidsCatalog, KidsStory } from './kidsCatalog'
import { coverPicture, KIDS_PATH, KIDS_READER_PATH, pagePicture } from './kidsConfig'
import KidsPageScroll from './KidsPageScroll'
import KidsPageText from './KidsPageText'
import { useKidsProgress } from './kidsProgress'
import KidsWaiting from './KidsWaiting'
import { PageToneContext, useKidsReading } from './kidsReading'
import KidsStoryBar from './KidsStoryBar'
import { StoryEndLinksView, TalkCard, type StoryEndLinks } from './KidsStoryEnd'
import { useStoryBars } from './useStoryBars'
import { KIDS } from './kidsTheme'
import { BigButton, KidsPicture, KidsText, StoryChips, StoryHeading } from './KidsUi'
import { useKidsCatalog, useKidsStoryText } from './useKidsCatalog'

type StoryText = NonNullable<ReturnType<typeof useKidsStoryText>['data']>

const TEXT_MAX_WIDTH = 720

/** How much the page's paper, rounded, lies over the foot of the picture. */
const SHEET = 26

/**
 * The picture stays while the words scroll under it. It is square: a tall phone shows nearly all
 * of it, a wide one cuts its foot.
 */
const pictureHeight = (width: number, height: number) =>
  Math.round(Math.min(height * 0.58, Math.max(height * 0.52, width))) + SHEET

/** A story page by page on a phone held upright: the picture, and its words scrolling under it. */
const Pages = ({
  story,
  text,
  page,
  onTap,
  onPage,
  ...links
}: {
  story: KidsStory
  text: StoryText
  page: number
  onTap: () => void
  onPage: (page: number) => void
} & StoryEndLinks) => {
  const insets = useSafeAreaInsets()
  const { isRead } = useKidsProgress()
  const { scale, line, tone } = useKidsReading()
  // `start`: the page a new width opens on. It never follows the swipe: iOS would jump to it
  // under the finger, and stop between two pages.
  const [box, setBox] = useState({ width: 0, height: 0, start: page })
  const scroll = useRef<ScrollView>(null)
  const { width, height, start } = box
  // The browser takes no first place for a list: back from the book, it goes to the page read.
  useLayoutEffect(() => {
    if (width > 0) scroll.current?.scrollTo({ x: start * width, animated: false })
  }, [width, start])
  const large = width > 600
  const words = 'w-full px-[22px]'
  const content = {
    flexGrow: 1,
    alignItems: 'center',
    paddingBottom: insets.bottom + 40,
  } as const
  return (
    <View
      style={{ flex: 1, backgroundColor: tone.paper }}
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
          {text.pages.map((pageText, index) => (
            <View key={index} style={{ width, height, backgroundColor: tone.paper }}>
              <Pressable accessible={false} onPress={onTap}>
                <KidsPicture
                  uri={pagePicture(story.id, index + 1)}
                  // The picture tapped holds the first page's place until its own has come.
                  placeholder={
                    index === 0 || index + 1 === story.cover
                      ? { uri: coverPicture(story.id) }
                      : undefined
                  }
                  priority={Math.abs(index - page) < 2 ? 'high' : 'low'}
                  style={{ width, height: pictureHeight(width, height) }}
                />
              </Pressable>
              <View
                className="flex-1 overflow-hidden"
                style={{
                  marginTop: -SHEET,
                  borderTopLeftRadius: SHEET,
                  borderTopRightRadius: SHEET,
                }}
              >
                <KidsPageScroll
                  shown={index === page}
                  onPress={onTap}
                  style={{ alignItems: 'center', paddingBottom: insets.bottom + 34 }}
                >
                  <Box className={`pt-[22px] ${words}`} style={{ maxWidth: TEXT_MAX_WIDTH }}>
                    {index === 0 && <StoryHeading story={story} size={large ? 36 : 28} />}
                    <KidsPageText
                      text={pageText}
                      names={text.names}
                      size={(large ? 28 : 23) * scale}
                      line={line}
                    />
                  </Box>
                </KidsPageScroll>
              </View>
            </View>
          ))}
          <ScrollView
            style={{ width, height }}
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="never"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <Pressable accessible={false} onPress={onTap} style={content}>
              <KidsPicture
                uri={coverPicture(story.id)}
                style={{ width, height: Math.min(width, height * 0.5) }}
              />
              <Box
                className={`gap-[30px] ${words}`}
                style={{ marginTop: -64, maxWidth: TEXT_MAX_WIDTH }}
              >
                <TalkCard
                  story={story}
                  question={text.question}
                  read={isRead(story)}
                  size={(large ? 32 : 26) * Math.min(1.3, scale)}
                />
                <StoryEndLinksView story={story} {...links} />
              </Box>
            </Pressable>
          </ScrollView>
        </ScrollView>
      )}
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
  const { tone } = useKidsReading()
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

  const shared = {
    story,
    page,
    onPage: goToPage,
    onTap: toggle,
    before,
    after,
    onStory: toStory,
    onPath: toPath,
  }

  return (
    <PageToneContext value={tone}>
      <View
        style={{ flex: 1, backgroundColor: tone.paper, overflow: 'hidden' }}
        onLayout={({ nativeEvent: { layout } }) =>
          setBox({ width: layout.width, height: layout.height })
        }
      >
        {!book ? (
          <Pages {...shared} text={text} />
        ) : (
          box.width > box.height && (
            <KidsBook
              {...shared}
              key={`${box.width}x${box.height}`}
              page={Math.min(page, story.pages)}
              pages={text.pages}
              names={text.names}
              question={text.question}
              width={box.width}
              height={box.height}
            />
          )
        )}
        <KidsStoryBar shown={controls} page={page} pages={story.pages} onClose={close} />
      </View>
    </PageToneContext>
  )
}

/** The story's picture where its first page will be, so the page has grown before its words come. */
const Opening = ({ story }: { story: KidsStory }) => {
  const { width, height } = useWindowDimensions()
  const { tone } = useKidsReading()
  return (
    <View style={{ flex: 1, backgroundColor: tone.paper }}>
      <KidsPicture
        uri={coverPicture(story.id)}
        transition={0}
        style={
          width > height
            ? { width: '50%', height: '100%' }
            : { width: '100%', height: pictureHeight(width, height) }
        }
      />
    </View>
  )
}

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
