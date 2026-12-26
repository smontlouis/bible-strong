// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PixelRatio, Platform, Pressable, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useReducedMotion } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'

import { AnimatedBox } from '~common/ui/Box'
import { useScreenReaderEnabled } from '~helpers/useScreenReaderEnabled'
import { CurlBook } from '~features/bible/pageCurl/curlBook'

import CurlSurface, { canCurl, type PageCapture } from './curl/CurlSurface'
import type { CurlSurfaceHandle } from './curl/types'
import type { KidsPerson, KidsStory } from './kidsCatalog'
import { coverPicture, pagePicture } from './kidsConfig'
import KidsPageText from './KidsPageText'
import { useKidsSheet } from './KidsSheet'
import { KIDS } from './kidsTheme'
import {
  BigButton,
  KidsPicture,
  KidsText,
  People,
  RoundButton,
  StoryHeading,
  storyControls,
} from './KidsUi'
import { useKidsHeader } from './useKidsHeader'

/** The colour of the paper (KIDS.paper), as the curl takes it. */
const PAPER = [1, 250 / 255, 240 / 255, 1] as const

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
    colors={['rgba(42, 22, 5, 0.36)', 'rgba(42, 22, 5, 0.09)', 'rgba(42, 22, 5, 0)']}
    locations={[0, 0.45, 1]}
    start={{ x: side === 'left' ? 1 : 0, y: 0 }}
    end={{ x: side === 'left' ? 0 : 1, y: 0 }}
    style={{
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: '16%',
      ...(side === 'left' ? { right: 0 } : { left: 0 }),
    }}
  />
)

/** The left page of an opening: a picture, and at the end the question to talk about. */
const LeftFace = ({
  opening,
  story,
  pages,
  question,
  scale,
  onShown,
  onNext,
}: Pages & {
  opening: number
  scale: number
  onShown: () => void
  onNext?: () => void
}) => {
  const { t } = useTranslation()
  return (
    <View style={{ flex: 1, backgroundColor: KIDS.paper }}>
      {opening < pages.length ? (
        <KidsPicture
          uri={pagePicture(story.id, opening + 1)}
          placeholder={opening + 1 === story.cover ? { uri: coverPicture(story.id) } : undefined}
          transition={0}
          // A mouse takes the page, not the picture on it.
          draggable={false}
          onLoad={onShown}
          style={{ flex: 1 }}
        />
      ) : (
        <View
          className="flex-1 justify-center gap-[10px]"
          style={{ paddingLeft: 28, paddingRight: 38 }}
        >
          <KidsText face="heavy" size={25 * scale}>
            {t('kids.talkAbout')}
          </KidsText>
          <KidsText size={18 * scale} line={1.5}>
            {question}
          </KidsText>
          {onNext && (
            <BigButton light label={t('kids.nextStory')} onPress={onNext} className="mt-[10px]" />
          )}
        </View>
      )}
      <Binding side="left" />
    </View>
  )
}

/** The right page: the words, and at the end the people met. */
const RightFace = ({
  opening,
  story,
  pages,
  names,
  scale,
  onPath,
}: Pages & { opening: number; scale: number; onPath: () => void }) => {
  const { t } = useTranslation()
  const sheet = useKidsSheet()
  const words = pages[opening]
  // The first page also carries the story's name.
  const length = (words?.length ?? 0) + (opening === 0 ? 110 : 0)
  const size = length > 330 ? 15.5 : length > 260 ? 17 : 19
  return (
    <View
      className="flex-1 justify-center"
      style={{
        backgroundColor: KIDS.paper,
        paddingTop: 18,
        paddingBottom: 28,
        paddingLeft: 38,
        paddingRight: 26,
      }}
    >
      {words ? (
        <>
          {opening === 0 && <StoryHeading story={story} size={22 * scale} />}
          <KidsPageText text={words} names={names} size={size * scale} line={1.5} />
          <KidsText
            size={14}
            color={KIDS.soft}
            style={{ position: 'absolute', bottom: 9, right: 24 }}
          >
            {t('kids.pageOf', { page: opening + 1, total: pages.length })}
          </KidsText>
        </>
      ) : (
        <>
          {story.people.length > 0 && (
            <>
              <KidsText face="heavy" size={24 * scale} className="mb-[12px]">
                {t('kids.whoDidYouMeet')}
              </KidsText>
              <People
                people={story.people.slice(0, 6)}
                size={56 * scale}
                onPress={person => sheet.open({ type: 'person', person })}
              />
            </>
          )}
          <BigButton label={t('kids.backToPath')} onPress={onPath} className="mt-[16px]" />
        </>
      )}
      <Binding side="right" />
    </View>
  )
}

/** Seconds after a finger let go of a page during which the browser may still report a tap. */
const TAP_AFTER_DRAG = 0.4
/** The width the close button takes at the left of the book, its margins included. */
const CLOSE_ROOM = 66
/** The part of a page, from its outer edge, where a tap turns it. */
const TURN_EDGE = 0.4
/** A picture slower than this comes in once the page has turned. */
const PICTURE_WAIT = 2500

/** The story as a book lying open: a picture on the left, its words on the right. */
const KidsBook = ({
  story,
  pages,
  names,
  question,
  width,
  height,
  page,
  controls,
  onTap,
  onPage,
  onClose,
  onPath,
  onNext,
}: Pages & {
  width: number
  height: number
  page: number
  controls: boolean
  /** A tap that turns no page. */
  onTap: () => void
  onPage: (page: number) => void
  onClose: () => void
  onPath: () => void
  onNext?: () => void
}) => {
  const { t } = useTranslation()
  const { side: camera } = useKidsHeader()
  const screenReader = useScreenReaderEnabled() && Platform.OS !== 'web'
  const curls = !useReducedMotion() && canCurl()
  const [opening, setOpening] = useState(page)
  const last = pages.length

  // The close button stands beside the book, never on its picture.
  const margin = Math.max(CLOSE_ROOM, camera + 6)
  const room = width - 2 * margin
  const bookHeight = Math.round(Math.min(height - 34, room / 1.35))
  const half = Math.round(Math.min(room, bookHeight * 2.05) / 2)
  const bookWidth = half * 2
  const book = {
    x: Math.round((width - bookWidth) / 2),
    y: Math.round((height - bookHeight) / 2),
    width: bookWidth,
    height: bookHeight,
  }
  const scale = Math.min(1.7, Math.max(0.9, bookHeight / 356))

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
    shown.current.has(index) || index >= last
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
  const steps = useRef({ picture, move, onPage })
  useEffect(() => {
    steps.current = { picture, move, onPage }
  })

  useEffect(() => {
    if (!curls) return
    const made = new CurlBook<PageCapture>({
      capture: () => steps.current.picture(),
      captureTurned: () => steps.current.picture(),
      turnReader: async forward => (steps.current.move(forward) ? 'turned' : 'refused'),
      release: capture => surface.current?.release(capture),
      paper: () => PAPER,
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
    const inside = x >= book.x && x <= book.x + bookWidth
    const fromEdge = forward ? book.x + bookWidth - x : x - book.x
    // A keyboard and a screen reader press the page itself, wherever it is.
    const turns = screenReader || !inside || fromEdge < half * TURN_EDGE
    if (turns && (forward ? opening < last : opening > 0)) turnPage(forward)
    else onTap()
  }

  const touched = useRef<readonly [number, number]>([0, 0])
  const drag = Gesture.Pan()
    .runOnJS(true)
    .enabled(curls)
    .maxPointers(1)
    .minDistance(8)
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

  const common = { story, pages, names, question, scale }
  const side = { width: half, height: bookHeight, overflow: 'hidden' } as const

  return (
    <View style={{ width, height }}>
      {/* The table the book lies on. */}
      <Pressable accessible={false} onPress={onTap} style={StyleSheet.absoluteFill} />
      <GestureDetector gesture={drag}>
        <View
          collapsable={false}
          style={{
            position: 'absolute',
            left: book.x,
            top: book.y,
            width: bookWidth,
            height: bookHeight,
          }}
        >
          {/* The cover, and the edge of the paper under the open pages. */}
          <View
            className="absolute rounded-[12px]"
            style={{ inset: -8, backgroundColor: '#4d2c17' }}
          />
          <View
            className="absolute rounded-[7px]"
            style={{ top: -2, bottom: -2, left: -5, right: -5, backgroundColor: '#e8d5b0' }}
          />
          <View
            className="absolute rounded-[6px]"
            style={{ top: -1, bottom: -1, left: -2, right: -2, backgroundColor: '#fff7e6' }}
          />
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
                {/* No button role: a page holds buttons of its own, and one cannot hold another. */}
                <Pressable
                  accessibilityLabel={t('kids.previousPage')}
                  onPress={({ nativeEvent }) => tapPage(nativeEvent.pageX, false)}
                  style={side}
                >
                  <LeftFace
                    {...common}
                    opening={index}
                    onShown={() => pictureShown(index)}
                    onNext={onNext}
                  />
                </Pressable>
                <Pressable
                  accessibilityLabel={t('kids.nextPage')}
                  onPress={({ nativeEvent }) => tapPage(nativeEvent.pageX, true)}
                  style={side}
                >
                  <RightFace {...common} opening={index} onPath={onPath} />
                </Pressable>
              </View>
            ) : null
          )}
        </View>
      </GestureDetector>
      {curls && <CurlSurface ref={surface} book={book} paper={PAPER} />}
      {/* In the corner, above a camera on that side. */}
      <AnimatedBox
        pointerEvents={controls ? 'box-none' : 'none'}
        className="absolute top-[10px] left-[11px]"
        style={storyControls(controls)}
      >
        <RoundButton icon="close" label={t('kids.close')} onPress={onClose} />
      </AnimatedBox>
    </View>
  )
}

export default KidsBook
