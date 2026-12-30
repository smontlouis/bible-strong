// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PixelRatio, Platform, Pressable, View, type GestureResponderEvent } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useReducedMotion } from 'react-native-reanimated'

import { CurlBook, type TurnOutcome } from '~features/bible/pageCurl/curlBook'
import { useHoverPointer } from '~helpers/useHoverPointer'
import { setInert } from '~helpers/useInert'
import { useScreenReaderEnabled } from '~helpers/useScreenReaderEnabled'

import CurlSurface, { canCurl, type PageCapture } from './curl/CurlSurface'
import type { CurlSurfaceHandle } from './curl/types'
import type { KidsPerson, KidsStory } from './kidsCatalog'
import { coverPicture, pagePicture } from './kidsConfig'
import KidsPageScroll from './KidsPageScroll'
import KidsPageText from './KidsPageText'
import { usePageKeys } from './usePageKeys'
import { useKidsProgress } from './kidsProgress'
import { useKidsReading } from './kidsReading'
import { StoryEndLinksView, TalkCard, type StoryEndLinks } from './KidsStoryEnd'
import { KIDS } from './kidsTheme'
import { KidsPicture, KidsText, PageArrows, StoryHeading } from './KidsUi'
import { useBareInsets } from '~common/PageBar/usePageBarRoom'

/** A colour of kidsTheme, `#rrggbb`, as the curl takes it. */
const rgba = (hex: string) =>
  [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).concat(1) as [
    number,
    number,
    number,
    number,
  ]

type Names = { person: KidsPerson; words: string[] }[]

type Pages = {
  story: KidsStory
  pages: string[]
  names: Names
  question: string
}

/** The paper darkens where it goes into the binding. */
const Binding = ({ side }: { side: 'left' | 'right' }) => (
  <LinearGradient
    pointerEvents="none"
    colors={['rgba(42, 22, 5, 0.32)', 'rgba(42, 22, 5, 0.08)', 'rgba(42, 22, 5, 0)']}
    locations={[0, 0.45, 1]}
    start={{ x: side === 'left' ? 1 : 0, y: 0 }}
    end={{ x: side === 'left' ? 0 : 1, y: 0 }}
    style={{
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: '11%',
      ...(side === 'left' ? { right: 0 } : { left: 0 }),
    }}
  />
)

/** How much larger the words of a book are than on a tablet: the wider its pages, up to a screen's. */
const growth = (width: number, height: number) =>
  Math.min(1.35, Math.max(1, Math.min(width / 1440, height / 860)))
/** What the arrow takes on the side of the words, with some air. */
const ARROW_ROOM = 76
/** The longest line of a page, in letters' heights: longer, the eye loses its way back. */
const LINE_LENGTH = 27

type Tap = { label: string; onPress: (event: GestureResponderEvent) => void }

/** The left page of an opening: a picture, and at the end the question laid over it. */
const LeftFace = ({
  opening,
  story,
  pages,
  question,
  large,
  onShown,
  tap,
}: Pages & { opening: number; large: boolean; onShown: () => void; tap: Tap }) => {
  const { isRead } = useKidsProgress()
  const { scale } = useKidsReading()
  const over = opening >= pages.length
  return (
    // No button role: a page holds buttons of its own, and one cannot hold another.
    <Pressable accessibilityLabel={tap.label} onPress={tap.onPress} style={{ flex: 1 }}>
      <KidsPicture
        name={over ? coverPicture(story.id) : pagePicture(story.id, opening + 1)}
        placeholder={opening + 1 === story.cover ? coverPicture(story.id) : undefined}
        transition={0}
        // A mouse takes the page, not the picture on it.
        draggable={false}
        onLoad={onShown}
        style={{ flex: 1 }}
      />
      {over && (
        <View className="absolute left-[22px] right-[30px] bottom-[26px]">
          <TalkCard
            story={story}
            question={question}
            read={isRead(story)}
            size={(large ? 30 : 21) * Math.min(1.2, scale)}
          />
        </View>
      )}
      <Binding side="left" />
    </Pressable>
  )
}

/** The right page: the words, which scroll when they are many, and at the end where to go on. */
const RightFace = ({
  opening,
  shown,
  story,
  pages,
  names,
  large,
  grown,
  arrow,
  clear,
  tap,
  foot,
  links,
}: Pages & {
  opening: number
  shown: boolean
  large: boolean
  grown: number
  /** Whether the arrow that turns the page stands on it. */
  arrow: boolean
  /** What a notch hides of the page, on its right. */
  clear: number
  tap: Tap
  /** What stands over the foot of its words. */
  foot: number
  links: StoryEndLinks
}) => {
  const { t } = useTranslation()
  const { scale, line } = useKidsReading()
  const words = pages[opening]
  const size = (large ? 27 : 21) * grown
  return (
    <View style={{ flex: 1 }}>
      <KidsPageScroll
        turned
        shown={shown}
        label={tap.label}
        onPress={tap.onPress}
        foot={words ? foot : 0}
        style={{
          justifyContent: 'center',
          // Under the bar of the pages, when it is called.
          paddingTop: 44,
          paddingBottom: large ? 44 : 30,
          paddingLeft: large ? 46 : 34,
          paddingRight: Math.max(arrow ? ARROW_ROOM : large ? 40 : 26, clear + 4),
        }}
      >
        {words ? (
          <View style={{ width: '100%', maxWidth: size * LINE_LENGTH, alignSelf: 'center' }}>
            {opening === 0 && <StoryHeading story={story} size={(large ? 34 : 25) * grown} />}
            <KidsPageText
              page={opening}
              text={words}
              names={names}
              size={size * scale}
              line={line}
            />
            <KidsText size={14} color={KIDS.soft} className="text-right mt-[14px]">
              {t('kids.pageOf', { page: opening + 1, total: pages.length })}
            </KidsText>
          </View>
        ) : (
          <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center' }}>
            <StoryEndLinksView story={story} swipes={false} {...links} />
          </View>
        )}
      </KidsPageScroll>
      <Binding side="right" />
    </View>
  )
}

/** Seconds after a finger let go of a page during which the browser may still report a tap. */
const TAP_AFTER_DRAG = 0.4
/** The part of a page, from its outer edge, where a tap turns it. */
const TURN_EDGE = 0.4
/** Frames after which what React has just changed is surely on the screen. */
const PAINTED_AFTER = 3
const afterFrames = (frames: number, then: () => void) => {
  if (frames === 0) then()
  else requestAnimationFrame(() => afterFrames(frames - 1, then))
}
/** A picture slower than this comes in once the page has turned. */
const PICTURE_WAIT = 2500

/** The story as a book open over the whole screen: a picture on the left, its words on the right. */
const KidsBook = ({
  story,
  pages,
  names,
  question,
  width,
  height,
  page,
  told,
  foot,
  onTap,
  onPage,
  ...links
}: Pages & {
  width: number
  height: number
  page: number
  /** The page the voice is on, which the book turns to. */
  told: number | undefined
  /** What stands over the foot of the words. */
  foot: number
  /** A tap that turns no page. */
  onTap: () => void
  onPage: (page: number) => void
} & StoryEndLinks) => {
  const { t } = useTranslation()
  const clear = useBareInsets()
  const { tone } = useKidsReading()
  const screenReader = useScreenReaderEnabled() && Platform.OS !== 'web'
  const mouse = useHoverPointer()
  const curls = !useReducedMotion() && canCurl()
  const [opening, setOpening] = useState(page)
  const last = pages.length

  // The binding falls in the middle, on the fold of an iPhone Duo.
  const half = Math.round(width / 2)
  const bookWidth = half * 2
  const bookHeight = height
  const book = { x: 0, y: 0, width: bookWidth, height: bookHeight }
  const large = height > 560
  const paper = rgba(tone.paper)

  // The openings around the one shown lie under it, ready to be pictured.
  const views = useRef(new Map<number, View>())
  const surface = useRef<CurlSurfaceHandle<PageCapture>>(null)
  const curl = useRef<CurlBook<PageCapture> | null>(null)
  // The opening the turn under way leads to: what the turn's own steps read.
  const current = useRef(page)
  const loaded = useRef(new Map<number, () => void>())
  const shown = useRef(new Set<number>())

  const pictureShown = (index: number) => {
    shown.current.add(index)
    loaded.current.get(index)?.()
  }
  const waitForPicture = (index: number) =>
    shown.current.has(index)
      ? Promise.resolve()
      : new Promise<void>(resolve => {
          loaded.current.set(index, resolve)
          setTimeout(resolve, PICTURE_WAIT)
        })
  const picture = async () => {
    const index = current.current
    await waitForPicture(index)
    const view = views.current.get(index)
    if (!view || !surface.current) throw new Error('KIDS_BOOK_NO_PAGE')
    return surface.current.capture(view, bookWidth)
  }
  const move = (forward: boolean) => {
    const next = current.current + (forward ? 1 : -1)
    if (next < 0 || next > last) return false
    current.current = next
    setOpening(next)
    return true
  }
  // A page let go of falls back flat over the opening it was uncovering. The book turns back under
  // it, and the page lifts away only once that is on the screen: the surface clears by itself, not
  // with the views, and the wrong opening would flash.
  const underPage = useRef(false)
  const turnedBack = useRef<() => void>(undefined)
  // The pages behind the open one are only there to be turned to.
  useEffect(() => {
    views.current.forEach((view, index) => setInert(view, index !== opening))
  })
  useEffect(() => {
    const done = turnedBack.current
    turnedBack.current = undefined
    if (done) afterFrames(PAINTED_AFTER, done)
  }, [opening])
  const turnUnder = async (forward: boolean): Promise<TurnOutcome> => {
    const back = underPage.current
    if (!move(forward)) return 'refused'
    underPage.current = true
    if (back) await new Promise<void>(resolve => (turnedBack.current = resolve))
    return 'turned'
  }
  // Read by the curl as it goes: always this render's.
  const steps = useRef({ picture, turnUnder, onPage, paper })
  useEffect(() => {
    steps.current = { picture, turnUnder, onPage, paper }
  })

  useEffect(() => {
    if (!curls) return
    const made = new CurlBook<PageCapture>({
      capture: () => steps.current.picture(),
      captureTurned: () => steps.current.picture(),
      turnReader: forward => steps.current.turnUnder(forward),
      release: capture => surface.current?.release(capture),
      paper: () => steps.current.paper,
      draw: scene => {
        surface.current?.draw(scene)
        if (scene) return
        // The page has landed.
        underPage.current = false
        steps.current.onPage(current.current)
      },
    })
    made.setLayout(bookWidth, bookHeight, PixelRatio.get(), true)
    curl.current = made
    return () => {
      made.destroy()
      curl.current = null
    }
  }, [curls, bookWidth, bookHeight])

  const turnPage = (forward: boolean) => {
    if (curl.current) curl.current.turn(forward)
    else if (move(forward)) onPage(current.current)
  }
  const previous = opening > 0 ? () => turnPage(false) : undefined
  const next = opening < last ? () => turnPage(true) : undefined
  usePageKeys(previous, next)
  useEffect(() => {
    if (told === undefined || told === current.current) return
    turnPage(told > current.current)
    // The voice turns the page, not the finger that is turning one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [told])
  // By its outer edge a page turns; anywhere else a tap calls the buttons, or sends them back. The
  // buttons stay for a mouse, which turns a page from anywhere on it.
  const tapPage = (x: number, forward: boolean) => {
    if (curl.current?.touchedWithin(TAP_AFTER_DRAG)) return
    const fromEdge = forward ? bookWidth - x : x
    // A keyboard presses the page itself, without a place.
    const turns = screenReader || mouse || !x || fromEdge < half * TURN_EDGE
    if (turns && (forward ? opening < last : opening > 0)) turnPage(forward)
    else onTap()
  }

  const touched = useRef<readonly [number, number]>([0, 0])
  const drag = Gesture.Pan()
    .runOnJS(true)
    .enabled(curls)
    .maxPointers(1)
    // Up and down the words scroll.
    .activeOffsetX([-10, 10])
    .failOffsetY([-12, 12])
    .onBegin(event => {
      touched.current = [event.x, event.y]
    })
    .onStart(event => {
      // The way the finger went says which page it takes: a browser counts in its speed what the
      // pointer did before it was down.
      curl.current?.dragStart(touched.current, [event.x, event.y], 0)
    })
    .onUpdate(event => curl.current?.dragMove([event.x, event.y]))
    .onEnd((event, success) => {
      if (success) curl.current?.dragEnd([event.x, event.y], event.velocityX)
      else curl.current?.dragCancel()
    })

  const grown = growth(width, height)
  const common = { story, pages, names, question, large }
  const side = { width: half, height: bookHeight, overflow: 'hidden' } as const

  return (
    <View style={{ width, height }}>
      <GestureDetector gesture={drag} touchAction="pan-y">
        <View collapsable={false} style={{ width: bookWidth, height: bookHeight }}>
          {[opening - 1, opening, opening + 1].map(index =>
            index >= 0 && index <= last ? (
              <View
                key={index}
                ref={view => {
                  if (view) views.current.set(index, view)
                  return () => void views.current.delete(index)
                }}
                collapsable={false}
                pointerEvents={index === opening ? 'auto' : 'none'}
                aria-hidden={index !== opening}
                importantForAccessibility={index === opening ? 'auto' : 'no-hide-descendants'}
                style={{
                  position: 'absolute',
                  inset: 0,
                  flexDirection: 'row',
                  zIndex: index === opening ? 1 : 0,
                }}
              >
                <View style={side}>
                  <LeftFace
                    {...common}
                    opening={index}
                    onShown={() => pictureShown(index)}
                    tap={{
                      label: t('kids.previousPage'),
                      onPress: ({ nativeEvent }) => tapPage(nativeEvent.pageX, false),
                    }}
                  />
                </View>
                <View style={side}>
                  <RightFace
                    {...common}
                    opening={index}
                    shown={index === opening}
                    grown={grown}
                    arrow={mouse}
                    clear={clear.right}
                    foot={foot}
                    links={links}
                    tap={{
                      label: t('kids.nextPage'),
                      onPress: ({ nativeEvent }) => tapPage(nativeEvent.pageX, true),
                    }}
                  />
                </View>
              </View>
            ) : null
          )}
        </View>
      </GestureDetector>
      {curls && <CurlSurface ref={surface} book={book} paper={paper} />}
      {mouse && <PageArrows previous={previous} next={next} />}
    </View>
  )
}

export default KidsBook
