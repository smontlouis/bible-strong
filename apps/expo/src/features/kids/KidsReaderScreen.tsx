// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { LinearGradient } from 'expo-linear-gradient'
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import Transition from 'react-native-screen-transitions'

import { useBareInsets } from '~common/PageBar/usePageBarRoom'
import Box from '~common/ui/Box'
import { useHoverPointer } from '~helpers/useHoverPointer'
import { setInert } from '~helpers/useInert'
import { useScreenReaderEnabled } from '~helpers/useScreenReaderEnabled'
import { useWebKeys } from '~helpers/useWebKeys'
import { goBackOrHome } from '~navigation/goBackOrHome'

import KidsBar from './KidsBar'
import KidsBook from './KidsBook'
import type { KidsCatalog, KidsStory } from './kidsCatalog'
import { coverPicture, KIDS_PATH, KIDS_READER_PATH, pagePicture } from './kidsConfig'
import KidsPageScroll from './KidsPageScroll'
import KidsPageText from './KidsPageText'
import { useKidsProgress } from './kidsProgress'
import { useKidsStoryVisit } from './kidsStats'
import { ChangingLanguage, Waiting } from './KidsWaiting'
import KidsWarning from './KidsWarning'
import { PageToneContext, pictureHeight, useKidsReading } from './kidsReading'
import ListenPlayer, { EASE_SHEET, OPENING, playerHeight } from './listen/ListenPlayer'
import { takeSound } from './listen/sound'
import { useGoingOn, type Telling } from './listen/useGoingOn'
import { useKidsListening } from './listen/useKidsListening'
import { useKidsSheet, useLanguageButton } from './KidsSheet'
import { StoryEndLinksView, TalkCard, type StoryEndLinks } from './KidsStoryEnd'
import StoryProgress from './StoryProgress'
import { tellerStage } from './teller/stage'
import Teller from './teller/Teller'
import { useTellerLine } from './teller/useTellerLine'
import { useFullScreenBars } from '~common/PageBar/useFullScreenBars'
import { KidsPicture, PageArrows, ROUND_BUTTON, StoryHeading } from './KidsUi'
import { useKidsCatalog, useKidsStoryText } from './useKidsCatalog'
import { usePageKeys } from './usePageKeys'
import { usePageTop } from './usePageTop'

type StoryText = NonNullable<ReturnType<typeof useKidsStoryText>['data']>

const TEXT_MAX_WIDTH = 720
/** Held upright: the line of the buttons over the bottom of the picture. */
const buttonsTop = (width: number, height: number) =>
  pictureHeight(width, height) - ROUND_BUTTON - 14
/** While Strobi tells a page held upright, its words rise over the foot of the picture. */
const lift = (width: number) => (width > 600 ? 100 : 56)
const words = 'w-full px-[22px]'
/** How long the buttons stay when a story opens. */
const GREETING = 4000
/** The storyteller's small picture. */
const tellerSize = (width: number, height: number) =>
  Math.min(width, height) < 560 ? (width > height ? 88 : 104) : 136

/** After the last words: the question to talk about, and where to go on. */
const EndPage = ({
  story,
  question,
  shown,
  width,
  height,
  onTap,
  ...links
}: {
  story: KidsStory
  question: string
  shown: boolean
  width: number
  height: number
  onTap: () => void
} & StoryEndLinks) => {
  const insets = useSafeAreaInsets()
  const { isRead } = useKidsProgress()
  const { scale } = useKidsReading()
  const { attach } = usePageTop(shown)
  const large = width > 600
  const content = {
    flexGrow: 1,
    alignItems: 'center',
    paddingBottom: insets.bottom + 40,
  } as const
  return (
    <Transition.ScrollView
      ref={attach}
      style={{ width, height }}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <Pressable accessible={false} tabIndex={-1} onPress={onTap} style={content}>
        <KidsPicture
          name={coverPicture(story.id)}
          style={{ width, height: Math.min(width, height * 0.5) }}
        />
        <Box className={`gap-[30px] ${words}`} style={{ marginTop: -64, maxWidth: TEXT_MAX_WIDTH }}>
          <TalkCard
            story={story}
            question={question}
            read={isRead(story)}
            size={(large ? 32 : 26) * Math.min(1.3, scale)}
          />
          <StoryEndLinksView story={story} swipes={!large} {...links} />
        </Box>
      </Pressable>
    </Transition.ScrollView>
  )
}

/** A story page by page on a phone held upright: the picture, and its words scrolling under it. */
const Pages = ({
  story,
  text,
  page,
  told,
  foot,
  onTap,
  onPage,
  ...links
}: {
  story: KidsStory
  text: StoryText
  page: number
  /** The page the voice is on, which the reader follows. */
  told: number | undefined
  /** What the player takes at the foot of the page; nothing before it opens. */
  foot: number
  onTap: () => void
  onPage: (page: number) => void
} & StoryEndLinks) => {
  const insets = useSafeAreaInsets()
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
  const turn = (step: number) => () =>
    scroll.current?.scrollTo({ x: (page + step) * width, animated: true })
  const previous = page > 0 ? turn(-1) : undefined
  const next = page < text.pages.length ? turn(1) : undefined
  usePageKeys(previous, next)
  useEffect(() => {
    if (told !== undefined && told !== page && width > 0)
      scroll.current?.scrollTo({ x: told * width, animated: true })
    // The voice turns the page, not the finger that is turning one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [told])
  const mouse = useHoverPointer()
  const views = useRef(new Map<number, View>())
  const hold = (index: number) => (view: View | null) => {
    if (view) views.current.set(index, view)
    return () => void views.current.delete(index)
  }
  // The Tab key would go through all the pages, and leave the one being read. A finger needs them.
  useEffect(() => {
    if (mouse) views.current.forEach((view, index) => setInert(view, index !== page))
  })
  const still = useReducedMotion()
  const rise = foot > 0 ? lift(width) : 0
  const rises = {
    transitionDuration: still ? 0 : OPENING,
    transitionTimingFunction: EASE_SHEET,
  }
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
            <View
              key={index}
              ref={hold(index)}
              style={{ width, height, backgroundColor: tone.paper }}
            >
              <Pressable accessible={false} tabIndex={-1} onPress={onTap}>
                <KidsPicture
                  name={pagePicture(story.id, index + 1)}
                  // The picture tapped holds the first page's place until its own has come.
                  placeholder={
                    index === 0 || index + 1 === story.cover ? coverPicture(story.id) : undefined
                  }
                  priority={Math.abs(index - page) < 2 ? 'high' : 'low'}
                  style={{ width, height: pictureHeight(width, height) }}
                />
              </Pressable>
              <Animated.View
                style={{ flex: 1, marginTop: -rise, transitionProperty: 'marginTop', ...rises }}
              >
                <KidsPageScroll
                  shown={index === page}
                  onPress={onTap}
                  foot={foot}
                  style={{ alignItems: 'center', paddingBottom: insets.bottom + 34 }}
                >
                  <Box className={`pt-[22px] ${words}`} style={{ maxWidth: TEXT_MAX_WIDTH }}>
                    {index === 0 && <StoryHeading story={story} size={large ? 36 : 28} />}
                    <KidsPageText
                      page={index}
                      text={pageText}
                      names={text.names}
                      size={(large ? 28 : 23) * scale}
                      line={line}
                    />
                  </Box>
                </KidsPageScroll>
                <LinearGradient
                  pointerEvents="none"
                  colors={tone.shade}
                  style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 14 }}
                />
              </Animated.View>
            </View>
          ))}
          <View ref={hold(text.pages.length)}>
            <EndPage
              story={story}
              question={text.question}
              shown={page >= text.pages.length}
              width={width}
              height={height}
              onTap={onTap}
              {...links}
            />
          </View>
        </ScrollView>
      )}
      {mouse && (
        <Animated.View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            inset: 0,
            transform: [{ translateY: -rise }],
            transitionProperty: 'transform',
            ...rises,
          }}
        >
          <PageArrows previous={previous} next={next} top={buttonsTop(width, height)} />
        </Animated.View>
      )}
    </View>
  )
}

const Reader = ({
  story,
  catalog,
  text,
  page,
  onPage,
  controls,
  onControls,
  opened,
  changing,
  immersed,
  onImmersed,
  mixing,
  onMixing,
  box,
  onBox,
}: {
  story: KidsStory
  catalog: KidsCatalog
  text: StoryText
  page: number
  onPage: (page: number) => void
  /** Whether the buttons show: a tap on the story calls them, and sends them back. */
  controls: boolean
  onControls: (shown: boolean) => void
  /** The story the reader first tapped. */
  opened: string
  /** Its words are on their way in another language. */
  changing: boolean
  /** The storyteller is at the front of the page. */
  immersed: boolean
  onImmersed: (immersed: boolean) => void
  /** The volumes are out. */
  mixing: boolean
  onMixing: (mixing: boolean) => void
  /** The page's size, known already when another story takes the place of the last. */
  box: { width: number; height: number }
  onBox: (box: { width: number; height: number }) => void
}) => {
  const router = useRouter()
  const window = useWindowDimensions()
  const { isRead, markRead } = useKidsProgress()
  const { tone } = useKidsReading()
  const mouse = useHoverPointer()

  const listening = useKidsListening(story, text.pages)
  const goingOn = useGoingOn(listening.status, immersed)
  // Opened to be heard: told once its voice is known, and only that time.
  const { listen } = useLocalSearchParams<{ listen?: Telling }>()
  const toTell = !!listen && listening.offered && !listening.locked
  // The storyteller is at the front from the first image: the page is not seen before her.
  const arriving = toTell && listen === 'teller'
  useEffect(() => {
    if (!toTell) return
    listening.play(page)
    onImmersed(arriving)
    // The player shows itself once, for who wants to stop.
    onControls(true)
    router.setParams({ listen: undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toTell])
  // Locked, it is only read: it must not start by itself once Premium is there.
  const refused = !!listen && listening.offered && listening.locked
  useEffect(() => {
    if (refused) router.setParams({ listen: undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refused])
  // Held upright, the picture then its words; in landscape, a book lying open.
  const book = window.width > window.height
  const live = ['loading', 'playing', 'paused'].includes(listening.status)
  // The player and the storyteller stay where they are when the status bar comes.
  const insets = useBareInsets()
  const low = box.height < 560
  // Over the bar a phone keeps at its foot: close to an iPhone's line, clear of Android's buttons.
  const under = Math.max(12, insets.bottom + (Platform.OS === 'android' ? 6 : -8))
  const line = useTellerLine(story, text.pages, listening.moods)
  const touchedAt = useRef(0)
  const touched = () => {
    touchedAt.current = Date.now()
  }
  const stage = tellerStage(box, {
    bottom: insets.bottom,
    right: insets.right,
    under,
    player: playerHeight({ low, mixing }),
  })
  const front = immersed && live && page < story.pages
  // Silent, she has nothing to do there.
  useEffect(() => {
    if (live || toTell) return
    onImmersed(false)
    onMixing(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live])
  const goToPage = (next: number) => {
    onPage(next)
    // The player stays, or not, as the listener left it.
    if (!live) onControls(false)
    listening.turned(next)
    if (next >= story.pages) markRead(story)
  }
  useKidsStoryVisit({ story, page, again: isRead(story), book })
  const toggle = () => onControls(!controls)
  const before = story.index > 0 ? catalog.stories[story.index - 1] : undefined
  const after = catalog.stories[story.index + 1]
  const toPath = () => router.dismissTo(KIDS_PATH)
  // The same page goes on with the other story, and still closes into the picture it came from.
  const toStory = (other: KidsStory) => {
    const telling = goingOn.telling()
    // Within the tap: a browser may refuse a sound that starts after it.
    if (telling) void takeSound()
    router.setParams({ from: opened, id: other.id, listen: telling })
  }

  const shared = {
    story,
    page,
    told: listening.page,
    foot: live ? playerHeight({ low, mixing: false }) + under : book && listening.offered ? 52 : 0,
    onPage: goToPage,
    onTap: toggle,
    before,
    after,
    onStory: toStory,
    onPath: toPath,
  }

  /** On the foot of the picture, where the words begin; in the book, against its binding. */
  const smallTeller = () => {
    const size = tellerSize(box.width, box.height)
    return book
      ? { size, left: box.width / 2 - size - 16, top: box.height - under - size }
      : {
          size,
          left: mouse && page > 0 ? 14 + ROUND_BUTTON + 10 : 14,
          top: pictureHeight(box.width, box.height) - lift(box.width) - size + 12,
        }
  }

  return (
    <PageToneContext value={tone}>
      <View
        style={{ flex: 1, backgroundColor: tone.paper, overflow: 'hidden' }}
        onTouchStart={touched}
        onPointerMove={touched}
        onLayout={({ nativeEvent: { layout } }) =>
          onBox({ width: layout.width, height: layout.height })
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
        {changing && <ChangingLanguage paper={tone.paper} />}
        {listening.offered && !listening.locked && !changing && box.width > 0 && (
          <Teller
            story={story}
            page={Math.min(page, story.pages - 1)}
            text={text.pages[Math.min(page, story.pages - 1)]}
            line={line}
            status={page < story.pages ? listening.status : 'ended'}
            box={box}
            small={smallTeller()}
            stage={stage}
            controls={controls}
            onControls={onControls}
            open={front || arriving}
            onOpen={onImmersed}
            touchedAt={touchedAt}
          />
        )}
        {listening.offered && !changing && box.width > 0 && (
          <ListenPlayer
            listening={{
              ...listening,
              play: from => {
                // Asked for by hand, the player stays.
                onControls(true)
                listening.play(from)
              },
              pause: () => {
                goingOn.stopped()
                listening.pause()
              },
            }}
            page={page}
            // Called with the other buttons; a voice awaited, or that failed, says so by itself.
            shown={
              page < story.pages &&
              !arriving &&
              (controls || listening.status === 'loading' || listening.status === 'failed')
            }
            low={low}
            blended={front}
            mixing={mixing}
            onMixing={onMixing}
            offer={
              book
                ? {
                    left: box.width * 0.75,
                    centred: true,
                    bottom: Math.max(14, insets.bottom, under),
                  }
                : {
                    // A mouse has its arrow to the page before in that corner.
                    left: mouse && page > 0 ? 14 + ROUND_BUTTON + 10 : 14,
                    bottom: box.height - buttonsTop(box.width, box.height) - ROUND_BUTTON,
                  }
            }
            bar={
              front
                ? stage.bar
                : book
                  ? // Under the words, so the picture stays whole.
                    { left: box.width / 2 + 24, width: box.width / 2 - 48, bottom: under }
                  : { left: 10, width: box.width - 20, bottom: under }
            }
          />
        )}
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
        name={coverPicture(story.id)}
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
  // The page opens with its buttons, so that one knows of them; they leave by themselves, once.
  const [called, setCalled] = useState(true)
  const [greeted, setGreeted] = useState(false)
  const callControls = (shown: boolean) => {
    setGreeted(true)
    setCalled(shown)
  }
  const sheet = useKidsSheet()
  const close = () => goBackOrHome(router)
  const { t } = useTranslation()
  const { tone } = useKidsReading()
  // How far each story is read: another one starts at its first page.
  const [place, setPlace] = useState({ id: '', page: 0 })
  // A screen reader keeps the buttons: it finds none it cannot see. (A browser never tells.) So
  // does a mouse, which has none to tap for on a page it cannot swipe.
  const screenReader = useScreenReaderEnabled() && Platform.OS !== 'web'
  const mouse = useHoverPointer()
  const [immersed, setImmersed] = useState(false)
  const [mixing, setMixing] = useState(false)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const controls = called || screenReader || (mouse && !immersed)
  // The story alone, without the status bar, which comes back as soon as the page starts to close.
  const here = usePathname() === KIDS_READER_PATH
  useFullScreenBars(here && !!story && !text.isError && !warning && !controls)
  // What opened last closes first.
  const back = () => {
    if (mixing) setMixing(false)
    else if (immersed) setImmersed(false)
    else close()
  }
  useWebKeys({ Escape: back }, here && !sheet.covered)
  const waiting = !story || text.isError
  const read = story?.id === place.id ? place.page : 0
  const changing = catalog.isPlaceholderData || text.isPlaceholderData
  const content = () => {
    if (waiting)
      return (
        <Waiting
          failed={catalog.isError || text.isError}
          onRetry={() => (catalog.isError ? catalog.refetch() : text.refetch())}
        />
      )
    if (!catalog.data || !text.data) return <Opening story={story} />
    if (warning)
      return (
        <>
          <KidsWarning story={story} onRead={() => setWarned(story.id)} onClose={close} />
          {changing && <ChangingLanguage paper={tone.paper} />}
        </>
      )
    return (
      <Reader
        key={story.id}
        page={read}
        onPage={page => setPlace({ id: story.id, page })}
        controls={controls}
        onControls={callControls}
        story={story}
        catalog={catalog.data}
        text={text.data}
        opened={from ?? story.id}
        changing={changing}
        immersed={immersed}
        onImmersed={setImmersed}
        mixing={mixing}
        onMixing={setMixing}
        box={box}
        onBox={setBox}
      />
    )
  }
  const told = !waiting && !!text.data
  const reading = told && !warning
  const greeting = reading && here && !sheet.covered && !greeted
  useEffect(() => {
    if (!greeting) return
    const timer = setTimeout(() => {
      setGreeted(true)
      setCalled(false)
    }, GREETING)
    return () => clearTimeout(timer)
  }, [greeting])
  const language = useLanguageButton()
  return (
    // Around every state of the page: moved in or out of it, a story would start again.
    <KidsBar
      shown={here && (waiting || (told && (warning || controls)))}
      tone={waiting ? undefined : tone}
      left={{ icon: 'close', label: t('kids.close'), onPress: close }}
      right={
        reading
          ? [
              language,
              {
                icon: 'letters',
                label: t('kids.reading.title'),
                onPress: () => sheet.open({ type: 'reading', sensitive: !!story.warning }),
              },
            ]
          : // Without a network, a language never read cannot come: the way back to the other.
            // So does the page before a hard story show it.
            waiting || warning
            ? language
            : undefined
      }
      center={reading && <StoryProgress page={read} pages={story.pages} />}
    >
      {content()}
    </KidsBar>
  )
}

export default KidsReaderScreen
