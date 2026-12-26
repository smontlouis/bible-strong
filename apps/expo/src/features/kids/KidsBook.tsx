// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, Pressable, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { LinearGradient } from 'expo-linear-gradient'

import Box from '~common/ui/Box'
import { useWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'

import type { KidsPerson, KidsStory } from './kidsCatalog'
import { coverPicture, pagePicture } from './kidsConfig'
import KidsPageText from './KidsPageText'
import { useKidsSheet } from './KidsSheet'
import { KIDS } from './kidsTheme'
import { BigButton, KidsPicture, KidsText, People, RoundButton } from './KidsUi'

/**
 * A sheet of paper is made of upright strips, each turned a little less than the one before: the
 * sheet curls as it goes over. Android cannot place a view with a full 3D matrix, so a sheet
 * there turns in one flat piece.
 */
const STRIPS = Platform.OS === 'android' ? 1 : 12
const CURL = Platform.OS === 'android' ? 0 : (64 * Math.PI) / 180
const IS_WEB = Platform.OS === 'web'
const NONE = -1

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
}: Pages & { opening: number; scale: number }) => {
  const { t } = useTranslation()
  return (
    <View style={{ flex: 1, backgroundColor: KIDS.paper }}>
      {opening < pages.length ? (
        <KidsPicture
          uri={pagePicture(story.id, opening + 1)}
          placeholder={opening + 1 === story.cover ? { uri: coverPicture(story.id) } : undefined}
          placeholderContentFit="cover"
          transition={0}
          style={{ flex: 1 }}
        />
      ) : (
        <View
          className="flex-1 justify-center gap-[10px]"
          style={{ paddingLeft: 28, paddingRight: 38, backgroundColor: KIDS.cream }}
        >
          <KidsText face="heavy" size={25 * scale}>
            {t('kids.talkAbout')}
          </KidsText>
          <KidsText size={18 * scale} line={1.5}>
            {question}
          </KidsText>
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
  const size = words && words.length > 330 ? 15.5 : words && words.length > 260 ? 17 : 19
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

/** Where each strip stands, from the binding out: its place, its depth and its angle. */
const poseStrips = (progress: number, strip: number) => {
  'worklet'
  const bend = (Math.sin(Math.PI * progress) * CURL) / STRIPS
  const start = Math.min(Math.PI, Math.max(0, Math.PI * progress + (bend * (STRIPS - 1)) / 2))
  let x = 0
  let z = 0
  return Array.from({ length: STRIPS }, (_, index) => {
    const angle = start - index * bend
    const pose = { x, z, angle }
    x += strip * Math.cos(angle)
    z += strip * Math.sin(angle)
    return pose
  })
}
type Pose = ReturnType<typeof poseStrips>[number]

const Strip = ({
  index,
  poses,
  width,
  height,
  strip,
  depth,
  front,
  back,
}: {
  index: number
  poses: SharedValue<Pose[]>
  width: number
  height: number
  strip: number
  depth: number
  front: ReactNode
  back: ReactNode
}) => {
  const place = useAnimatedStyle(() => {
    const { x, z, angle } = poses.get()[index]
    if (STRIPS === 1)
      return {
        transformOrigin: ['0%', '50%', 0],
        transform: [{ perspective: depth }, { rotateY: `${-angle}rad` }],
      }
    // The strip's own turn and place, then the view of the whole book from its middle. A view is
    // transformed around its centre, hence the halves.
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const half = strip / 2
    const near = z + sin * half
    const w = 1 - near / depth
    // prettier-ignore
    const matrix = [
      cos + (half * sin) / depth, 0, sin, -sin / depth,
      0, 1, 0, 0,
      0, 0, 1, 0,
      x + cos * half - half * w, 0, near, w,
    ]
    // The browser reads sixteen numbers under another name.
    return {
      transform: [IS_WEB ? ({ matrix3d: matrix } as unknown as { matrix: number[] }) : { matrix }],
    }
  })
  // The side that faces the reader, whatever the angle it is seen from.
  const seen = useDerivedValue(() => {
    const { x, z, angle } = poses.get()[index]
    const farX = x + strip * Math.cos(angle)
    const farZ = z + strip * Math.sin(angle)
    return farX / (1 - farZ / depth) >= x / (1 - z / depth)
  })
  const frontStyle = useAnimatedStyle(() => ({ opacity: seen.get() ? 1 : 0 }))
  const backStyle = useAnimatedStyle(() => ({ opacity: seen.get() ? 0 : 1 }))
  const shade = useAnimatedStyle(() => ({
    opacity: (1 - Math.abs(Math.cos(poses.get()[index].angle))) * 0.34,
  }))
  const fill = { position: 'absolute', top: 0, left: 0, width: strip, height } as const
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 0, top: 0, width: strip + (STRIPS > 1 ? 0.6 : 0), height },
        place,
      ]}
    >
      <Animated.View style={[{ ...fill, width: strip + 0.6, overflow: 'hidden' }, frontStyle]}>
        <View style={{ position: 'absolute', left: -index * strip, width, height }}>{front}</View>
      </Animated.View>
      <Animated.View
        style={[
          { ...fill, width: strip + 0.6, overflow: 'hidden', transform: [{ scaleX: -1 }] },
          backStyle,
        ]}
      >
        <View style={{ position: 'absolute', left: -(STRIPS - 1 - index) * strip, width, height }}>
          {back}
        </View>
      </Animated.View>
      <Animated.View style={[{ ...fill, width: strip + 0.6, backgroundColor: '#3a1f08' }, shade]} />
    </Animated.View>
  )
}

/** The sheet between two openings: words on its front, the next picture on its back. */
const Leaf = ({
  sheet,
  opening,
  moving,
  progress,
  width,
  height,
  front,
  back,
}: {
  sheet: number
  opening: number
  moving: SharedValue<number>
  progress: SharedValue<number>
  width: number
  height: number
  front: ReactNode
  back: ReactNode
}) => {
  const strip = width / STRIPS
  const poses = useDerivedValue(() =>
    poseStrips(moving.get() === sheet ? progress.get() : sheet < opening ? 1 : 0, strip)
  )
  const order = useAnimatedStyle(() => ({ zIndex: moving.get() === sheet ? 3 : 1 }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: width, top: 0, width, height }, order]}
    >
      {Array.from({ length: STRIPS }, (_, index) => (
        <Strip
          key={index}
          index={index}
          poses={poses}
          width={width}
          height={height}
          strip={strip}
          depth={width * 4.4}
          front={front}
          back={back}
        />
      ))}
    </Animated.View>
  )
}

/** The story as a book lying open: a picture on the left, its words on the right. */
const KidsBook = ({
  story,
  pages,
  names,
  question,
  width,
  height,
  turned,
  page,
  onPage,
  onClose,
  onPath,
}: Pages & {
  width: number
  height: number
  /** The page turned the book itself: the finger moves along the other axis of the screen. */
  turned: boolean
  page: number
  onPage: (page: number) => void
  onClose: () => void
  onPath: () => void
}) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const headerInset = useWorkspaceHeaderInset()
  const [opening, setOpening] = useState(page)
  const moving = useSharedValue(NONE)
  const progress = useSharedValue(0)
  const from = useSharedValue(0)
  const last = pages.length

  // The room beside the camera, which is on the left once the page has turned itself.
  const camera = turned ? insets.top : Math.max(insets.left, insets.right)
  const bookHeight = Math.min(height - 34, (width - 40) / 1.35)
  const bookWidth = Math.min(width - Math.max(40, 2 * camera + 12), bookHeight * 2.05)
  const half = bookWidth / 2
  const scale = Math.min(1.7, Math.max(0.9, bookHeight / 356))

  // The flat pages come back once the opening they show is the one the sheet has uncovered.
  useEffect(() => {
    moving.set(NONE)
  }, [opening, moving])

  const settle = (next: number) => {
    if (next === opening) {
      moving.set(NONE)
      return
    }
    setOpening(next)
    onPage(next)
  }
  const finish = (sheet: number, to: 0 | 1) => {
    'worklet'
    progress.set(
      withTiming(
        to,
        {
          duration: Math.max(180, 620 * Math.abs(to - progress.get())),
          easing: Easing.inOut(Easing.quad),
        },
        finished => {
          if (finished) scheduleOnRN(settle, to ? sheet + 1 : sheet)
        }
      )
    )
  }
  const start = (forward: boolean) => {
    'worklet'
    const sheet = forward ? opening : opening - 1
    if (moving.get() !== NONE || sheet < 0 || sheet >= last) return false
    progress.set(forward ? 0 : 1)
    moving.set(sheet)
    return true
  }
  const turnPage = (forward: boolean) => {
    if (start(forward)) finish(forward ? opening : opening - 1, forward ? 1 : 0)
  }

  const drag = Gesture.Pan()
    .minDistance(9)
    .onStart(event => {
      const travelled = turned ? event.translationY : event.translationX
      from.set(turned ? event.absoluteY : event.absoluteX)
      if (!start(travelled < 0)) from.set(Number.NaN)
    })
    .onUpdate(event => {
      if (Number.isNaN(from.get())) return
      const travelled = ((turned ? event.absoluteY : event.absoluteX) - from.get()) / (half * 1.6)
      const base = moving.get() === opening ? 0 : 1
      progress.set(Math.min(1, Math.max(0, base - travelled)))
    })
    .onEnd(event => {
      if (Number.isNaN(from.get())) return
      const speed = turned ? event.velocityY : event.velocityX
      const sheet = moving.get()
      const forward = sheet === opening
      if (forward) finish(sheet, progress.get() > 0.35 || speed < -350 ? 1 : 0)
      else finish(sheet, progress.get() < 0.65 || speed > 350 ? 0 : 1)
    })

  const flat = useAnimatedStyle(() => ({
    opacity: moving.get() === NONE ? 1 : 0,
    zIndex: moving.get() === NONE ? 5 : 0,
  }))

  const common = { story, pages, names, question, scale }
  const left = (index: number) => <LeftFace {...common} opening={index} />
  const right = (index: number) => <RightFace {...common} opening={index} onPath={onPath} />
  const place = (side: 0 | 1) =>
    ({ position: 'absolute', top: 0, left: side * half, width: half, height: bookHeight }) as const

  return (
    <View style={{ width, height }}>
      <GestureDetector gesture={drag}>
        <View
          collapsable={false}
          style={{
            position: 'absolute',
            left: (width - bookWidth) / 2,
            top: (height - bookHeight) / 2,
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
          {opening > 0 && <View style={place(0)}>{left(opening - 1)}</View>}
          {opening < last && <View style={place(1)}>{right(opening + 1)}</View>}
          {opening === 0 && <View style={place(0)}>{left(0)}</View>}
          {opening === last && <View style={place(1)}>{right(last)}</View>}
          {[opening - 1, opening].map(sheet =>
            sheet >= 0 && sheet < last ? (
              <Leaf
                key={sheet}
                sheet={sheet}
                opening={opening}
                moving={moving}
                progress={progress}
                width={half}
                height={bookHeight}
                front={right(sheet)}
                back={left(sheet + 1)}
              />
            ) : null
          )}
          <Animated.View style={[{ position: 'absolute', inset: 0 }, flat]}>
            {/* No button role: a page holds buttons of its own, and one cannot hold another. */}
            <Pressable
              accessibilityLabel={t('kids.previousPage')}
              disabled={opening === 0}
              onPress={() => turnPage(false)}
              style={[place(0), { overflow: 'hidden' }]}
            >
              {left(opening)}
            </Pressable>
            <Pressable
              accessibilityLabel={t('kids.nextPage')}
              disabled={opening === last}
              onPress={() => turnPage(true)}
              style={[place(1), { overflow: 'hidden' }]}
            >
              {right(opening)}
            </Pressable>
          </Animated.View>
        </View>
      </GestureDetector>
      <Box
        className="absolute top-[10px]"
        style={{ left: turned ? insets.top : Math.max(insets.left + 8, headerInset) }}
      >
        <RoundButton icon="close" label={t('kids.closeBook')} onPress={onClose} />
      </Box>
    </View>
  )
}

export default KidsBook
