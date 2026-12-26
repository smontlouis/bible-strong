// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { LinearGradient } from 'expo-linear-gradient'
import { use, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  View,
  type GestureResponderEvent,
} from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useReducedMotion } from 'react-native-reanimated'

import { CurlBook } from '~features/bible/pageCurl/curlBook'
import { useScreenReaderEnabled } from '~helpers/useScreenReaderEnabled'

import CurlSurface, { canCurl, type PageCapture } from './curl/CurlSurface'
import type { CurlSurfaceHandle } from './curl/types'
import type { KidsPerson, KidsStory } from './kidsCatalog'
import { coverPicture, pagePicture } from './kidsConfig'
import KidsPageText from './KidsPageText'
import { useKidsProgress } from './kidsProgress'
import { PageToneContext, useKidsReading } from './kidsReading'
import { StoryEndLinksView, TalkCard, type StoryEndLinks } from './KidsStoryEnd'
import { KIDS } from './kidsTheme'
import { KidsPicture, KidsText, StoryHeading } from './KidsUi'
import { useBareInsets } from './useKidsHeader'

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
        uri={over ? coverPicture(story.id) : pagePicture(story.id, opening + 1)}
        placeholder={opening + 1 === story.cover ? { uri: coverPicture(story.id) } : undefined}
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
  clear,
  tap,
  links,
}: Pages & {
  opening: number
  shown: boolean
  large: boolean
  /** What a notch hides of the page, on its right. */
  clear: number
  tap: Tap
  links: StoryEndLinks
}) => {
  const { t } = useTranslation()
  const { scale, line } = useKidsReading()
  const { paper } = use(PageToneContext)
  const scroll = useRef<ScrollView>(null)
  const words = pages[opening]
  // A page left half read opens on its first words the next time.
  useEffect(() => {
    if (!shown) scroll.current?.scrollTo({ y: 0, animated: false })
  }, [shown])
  return (
    <View style={{ flex: 1, backgroundColor: paper }}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <Pressable
          accessibilityLabel={tap.label}
          onPress={tap.onPress}
          style={{
            flexGrow: 1,
            justifyContent: 'center',
            paddingVertical: large ? 44 : 30,
            paddingLeft: large ? 46 : 34,
            paddingRight: Math.max(large ? 40 : 26, clear + 4),
          }}
        >
          {words ? (
            <>
              {opening === 0 && <StoryHeading story={story} size={large ? 34 : 25} />}
              <KidsPageText
                text={words}
                names={names}
                size={(large ? 27 : 21) * scale}
                line={line}
              />
              <KidsText size={14} color={KIDS.soft} className="text-right mt-[14px]">
                {t('kids.pageOf', { page: opening + 1, total: pages.length })}
              </KidsText>
            </>
          ) : (
            <StoryEndLinksView story={story} swipes={false} {...links} />
          )}
        </Pressable>
      </ScrollView>
      <Binding side="right" />
    </View>
  )
}

/** Seconds after a finger let go of a page during which the browser may still report a tap. */
const TAP_AFTER_DRAG = 0.4
/** The part of a page, from its outer edge, where a tap turns it. */
const TURN_EDGE = 0.4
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
  onTap,
  onPage,
  ...links
}: Pages & {
  width: number
  height: number
  page: number
  /** A tap that turns no page. */
  onTap: () => void
  onPage: (page: number) => void
} & StoryEndLinks) => {
  const { t } = useTranslation()
  const clear = useBareInsets()
  const { tone } = useKidsReading()
  const screenReader = useScreenReaderEnabled() && Platform.OS !== 'web'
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
  // Read by the curl as it goes: always this render's.
  const steps = useRef({ picture, move, onPage, paper })
  useEffect(() => {
    steps.current = { picture, move, onPage, paper }
  })

  useEffect(() => {
    if (!curls) return
    const made = new CurlBook<PageCapture>({
      capture: () => steps.current.picture(),
      captureTurned: () => steps.current.picture(),
      turnReader: async forward => (steps.current.move(forward) ? 'turned' : 'refused'),
      release: capture => surface.current?.release(capture),
      paper: () => steps.current.paper,
      draw: scene => {
        surface.current?.draw(scene)
        // The page has landed.
        if (!scene) steps.current.onPage(current.current)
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
  // By its outer edge a page turns; anywhere else a tap calls the buttons, or sends them back.
  const tapPage = (x: number, forward: boolean) => {
    if (curl.current?.touchedWithin(TAP_AFTER_DRAG)) return
    const fromEdge = forward ? bookWidth - x : x
    // A keyboard presses the page itself, without a place.
    const turns = screenReader || !x || fromEdge < half * TURN_EDGE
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
                    clear={clear.right}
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
    </View>
  )
}

export default KidsBook
