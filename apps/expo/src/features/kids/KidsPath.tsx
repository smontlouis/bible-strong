// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { createContext, use, useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { PixelRatio, Platform, Pressable, View, type ViewStyle } from 'react-native'
import Animated, {
  interpolateColor,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import Transition from 'react-native-screen-transitions'
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets'
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg'

import Box from '~common/ui/Box'

import AtlasLoop from './AtlasLoop'
import type { Atlas, KidsCatalog, KidsSeries, KidsStory } from './kidsCatalog'
import { coverPicture, decorPicture, slicePicture } from './kidsConfig'
import {
  layoutPath,
  SLICE_COUNT,
  segmentCurve,
  signScale,
  stretchTiles,
  walkTable,
  type KidsPathLayout,
  type PathSegment,
  type PathStop,
  type PathThing,
} from './kidsPathLayout'
import { prefetchKids, syncKidsFiles } from './kidsFiles'
import KidsImage from './KidsImage'
import KidsLogo from './KidsLogo'
import KidsMelt from './KidsMelt'
import KidsPathLoader from './KidsPathLoader'
import KidsSlice from './KidsSlice'
import KidsSurroundings from './KidsSurroundings'
import { KIDS } from './kidsTheme'
import { seriesBoundary } from './kidsTransition'
import { KidsPicture, KidsText, WoodenSign } from './KidsUi'
import { useKidsClock } from './useKidsClock'
import { usePageBarRoom } from '~common/PageBar/usePageBarRoom'

/**
 * Android sends every mounted picture to the graphics chip again at each frame, those out of sight
 * too, once together they pass its cache (121 MB on a 1080 pixel wide screen): the page then falls
 * to five frames a second. There it holds less ready, over the small painting that is always here.
 */
const ANDROID = Platform.OS === 'android'
/** How far past the screen the scenery stands ready, and how often that is looked at. */
const MARGIN = 700
/** The painting itself is asked for from further away: it takes the longest to come. */
const SLICE_MARGIN = ANDROID ? 300 : 1500
/** The same for what moves: its sheets are the heaviest pictures of the page. */
const MOVING_MARGIN = ANDROID ? 150 : MARGIN
const CHUNK = 350
/** The painting fills the page up to here; past that it would only grow blurred. */
const PATH_FILLS = 860
/** The painting on a wider page, in the middle of its land. */
const PATH_WIDTH = 720
/** On a wider page: how far its edges melt into the land around it. */
const MELT = 110
/** The bands a stretch of the path is drawn in on Android, and how far its line reaches. */
const STRETCH_BAND = 80
const STRETCH_REACH = 27
/** The sky of the opening picture. */
const SKY = '#fee2b9'
/** Atlases of the things beside the path; the others are single pictures that sway. */
const FLYING = /colombe|corbeau|etoile|nuage/
const FLOATING = /barque|voilier|poisson/
/** A jump the page never finishes, cut short without a word, is over after this long. */
const JUMP_LIMIT = 2500
const NOT_FLYING = -1

/** The stretch of the path that stands ready around a chunk. */
const readyAround = (chunk: number, viewport: number) => ({
  from: chunk * CHUNK - MARGIN,
  to: (chunk + 1) * CHUNK + viewport + MARGIN,
})

/** Off while the page opens: what it opens on is there at once. */
const FadesIn = createContext(false)

/** What joins the path after that comes in softly: it shows when the reader gets there first. */
const useFadeIn = () => {
  const fades = use(FadesIn)
  const shown = useSharedValue(fades ? 0 : 1)
  useEffect(() => {
    shown.set(withTiming(1, { duration: 280 }))
  }, [shown])
  return shown
}

/** The same, for what has no movement of its own. */
const FadeIn = ({ style, children }: { style: ViewStyle; children: ReactNode }) => {
  const shown = useFadeIn()
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() }))
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, style, fade]}>
      {children}
    </Animated.View>
  )
}

const Stretch = ({
  segment,
  width,
  scale,
  isRead,
}: {
  segment: PathSegment
  width: number
  scale: number
  isRead: (story: KidsStory) => boolean
}) => {
  const top = PixelRatio.roundToNearestPixel(segment.from.y - 30 * scale)
  const height = segment.to.y - segment.from.y + 60 * scale
  const tiles = ANDROID
    ? stretchTiles(segment, {
        top,
        height,
        band: STRETCH_BAND * scale,
        reach: STRETCH_REACH * scale,
        overlap: 1 / PixelRatio.get(),
        round: PixelRatio.roundToNearestPixel,
      })
    : [{ left: 0, top, width, height, drawn: height }]
  const curve = segmentCurve(segment, top)
  const line = { fill: 'none' as const, strokeLinecap: 'round' as const }
  return (
    <FadeIn style={{ left: 0, top }}>
      {tiles.map(tile => (
        <Svg
          key={tile.top}
          width={tile.width}
          height={tile.height}
          style={{ position: 'absolute', left: tile.left, top: tile.top - top }}
        >
          {/* Each band stops where the next starts, or what is see-through would show twice. */}
          <Defs>
            <ClipPath id="kidsBand">
              <Rect width={tile.width} height={tile.drawn} />
            </ClipPath>
          </Defs>
          <G clipPath={tiles.length > 1 ? 'url(#kidsBand)' : undefined}>
            <G x={-tile.left} y={top - tile.top}>
              {!segment.series ? (
                <>
                  {/* The way in comes out of the painted path of the opening picture. */}
                  <Defs>
                    {[
                      ['kidsWayEdge', '#e9cf9d'],
                      ['kidsWay', '#fbeccb'],
                    ].map(([id, color]) => (
                      <LinearGradient
                        key={id}
                        id={id}
                        gradientUnits="userSpaceOnUse"
                        x1="0"
                        x2="0"
                        y1={40 * scale}
                        y2={160 * scale}
                      >
                        <Stop offset="0" stopColor={color} stopOpacity={0} />
                        <Stop offset="1" stopColor={color} stopOpacity={1} />
                      </LinearGradient>
                    ))}
                  </Defs>
                  <Path {...line} d={curve} stroke="url(#kidsWayEdge)" strokeWidth={38 * scale} />
                  <Path {...line} d={curve} stroke="url(#kidsWay)" strokeWidth={30 * scale} />
                </>
              ) : segment.water ? (
                <>
                  <Path {...line} d={curve} stroke="#c4e9e4" strokeWidth={38 * scale} />
                  <Path {...line} d={curve} stroke="#e2f5f1" strokeWidth={30 * scale} />
                </>
              ) : (
                <>
                  <G y={4 * scale}>
                    <Path
                      {...line}
                      d={curve}
                      stroke="#5a3a1a"
                      strokeOpacity={0.22}
                      strokeWidth={42 * scale}
                    />
                  </G>
                  <Path {...line} d={curve} stroke="#e9cf9d" strokeWidth={38 * scale} />
                  <Path {...line} d={curve} stroke="#fbeccb" strokeWidth={30 * scale} />
                </>
              )}
              {segment.series?.stories.map((story, index) => {
                const { x, y } = segment.lanterns[index]
                const glow = 11 * scale
                if (y + glow < tile.top || y - glow > tile.top + tile.height) return null
                const lit = isRead(story)
                return (
                  <G key={story.id} x={x} y={y - top}>
                    {lit && <Circle r={glow} fill={KIDS.gold} opacity={0.45} />}
                    <Circle
                      r={5.5 * scale}
                      fill={lit ? KIDS.gold : KIDS.paper}
                      stroke={lit ? '#c9760c' : '#a88a5c'}
                      strokeWidth={2}
                    />
                  </G>
                )
              })}
            </G>
          </G>
        </Svg>
      ))}
    </FadeIn>
  )
}

/** Where the reader is: a gold ring that opens again and again. */
const Halo = ({ size, clock }: { size: number; clock: SharedValue<number> }) => {
  const style = useAnimatedStyle(() => {
    const t = (clock.get() % 2) / 2
    const eased = 1 - (1 - t) * (1 - t)
    return { opacity: 1 - eased, transform: [{ scale: 0.92 + 0.33 * eased }] }
  })
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: -6,
          top: -6,
          width: size + 12,
          height: size + 12,
          borderRadius: size,
          borderWidth: 5,
          borderColor: KIDS.gold,
        },
        style,
      ]}
    />
  )
}

const StopMedallion = ({
  stop,
  read,
  current,
  size,
  scrollY,
  viewport,
  clock,
  onPress,
}: {
  stop: PathStop
  read: number
  current: boolean
  size: number
  scrollY: SharedValue<number>
  viewport: number
  clock: SharedValue<number>
  onPress: () => void
}) => {
  const total = stop.series.stories.length
  const press = useSharedValue(1)
  const shown = useFadeIn()
  // A number, not the stop: a worklet cannot carry the series and its stories, which name each other.
  const { y } = stop
  const near = useDerivedValue(() => y > scrollY.get() + 60 && y < scrollY.get() + viewport - 90)
  // It settles in as it comes on screen.
  const settle = useDerivedValue(() =>
    withSpring(near.get() ? 1 : 0.84, { damping: 11, stiffness: 150, mass: 0.9 })
  )
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ scale: settle.get() * press.get() }],
  }))
  const radius = 51
  const around = 2 * Math.PI * radius
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: stop.x - size / 2,
          top: stop.y - size / 2,
          width: size,
          height: size,
        },
        style,
      ]}
    >
      {current && <Halo size={size} clock={clock} />}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={stop.series.title}
        onPress={onPress}
        onPressIn={() => press.set(withSpring(0.92, { damping: 18, stiffness: 400 }))}
        onPressOut={() => press.set(withSpring(1, { damping: 9, stiffness: 260 }))}
        style={{ width: size, height: size }}
      >
        <Transition.Boundary
          id={seriesBoundary(stop.series)}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        >
          <Svg width={size} height={size} viewBox="0 0 112 112" style={{ position: 'absolute' }}>
            <Circle cx={56} cy={56} r={55} fill={KIDS.paper} />
            <Circle cx={56} cy={56} r={radius} fill="none" stroke={KIDS.line} strokeWidth={5} />
            {read > 0 && (
              <Circle
                cx={56}
                cy={56}
                r={radius}
                fill="none"
                stroke="#ffc021"
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray={[(around * read) / total, around * 2]}
                transform="rotate(-90 56 56)"
              />
            )}
          </Svg>
          <KidsPicture
            name={coverPicture(stop.series.stories[0].id)}
            style={{
              position: 'absolute',
              left: size * 0.09,
              top: size * 0.09,
              width: size * 0.82,
              height: size * 0.82,
              borderRadius: size,
            }}
          />
        </Transition.Boundary>
      </Pressable>
    </Animated.View>
  )
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

const StopName = ({
  stop,
  read,
  width,
  size,
  onPress,
}: {
  stop: PathStop
  read: number
  width: number
  size: number
  onPress: () => void
}) => {
  const { t } = useTranslation()
  const left = stop.x < width / 2
  const gap = size / 2 + 6
  const shown = useFadeIn()
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() }))
  return (
    // Centred on its medallion by the layout: measured, then placed by its height, it could be
    // rounded to another height at each place and never settle.
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: stop.y - size,
        height: size * 2,
        justifyContent: 'center',
        ...(left ? { left: stop.x + gap } : { right: width - stop.x + gap }),
      }}
    >
      <AnimatedPressable
        importantForAccessibility="no"
        accessibilityElementsHidden
        onPress={onPress}
        style={[
          {
            maxWidth: Math.min(width - size - 56, 270),
            backgroundColor: KIDS.paper,
            borderRadius: 18,
            paddingHorizontal: 14,
            paddingTop: 9,
            paddingBottom: 10,
            boxShadow: '0px 3px 0px rgba(58, 35, 11, 0.13)',
          },
          fade,
        ]}
      >
        <KidsText face="title" size={18}>
          {stop.series.title}
        </KidsText>
        <KidsText size={14} color={KIDS.soft} className="mt-[2px]">
          {t('kids.stories', { count: stop.series.stories.length })}
          {read > 0 && ` · ${t('kids.readShort', { count: read })}`}
        </KidsText>
      </AnimatedPressable>
    </View>
  )
}

/** The picture of a thing: a drawn loop when it has one, else a single painting. */
const Drawing = ({
  name,
  width,
  atlases,
  clock,
  phase,
  mirrored,
}: {
  name: string
  width: number
  atlases: Record<string, Atlas>
  clock: SharedValue<number>
  phase: number
  mirrored?: boolean
}) => {
  const atlas = atlases[name]
  if (atlas)
    return (
      <AtlasLoop
        name={name}
        atlas={atlas}
        width={width}
        height={(width * atlas[1]) / atlas[0]}
        clock={clock}
        phase={phase}
        mirrored={mirrored}
      />
    )
  return (
    <KidsImage
      name={decorPicture(name)}
      contentFit="contain"
      contentPosition="bottom"
      transition={200}
      accessible={false}
      style={{ width, height: width, transform: [{ scaleX: mirrored ? -1 : 1 }] }}
    />
  )
}

const Shadow = ({ width }: { width: number }) => (
  <View
    style={{
      position: 'absolute',
      left: '14%',
      bottom: '3%',
      width: width * 0.72,
      height: width * 0.1,
      borderRadius: '50%',
      backgroundColor: 'rgba(42, 26, 10, 0.12)',
      boxShadow: `0px 0px ${width * 0.05}px rgba(42, 26, 10, 0.16)`,
    }}
  />
)

/** An animal that walks from one medallion to the next, small as it leaves and as it arrives. */
const Walker = ({
  thing,
  width,
  scale,
  atlases,
  clock,
}: {
  thing: PathThing
  width: number
  scale: number
  atlases: Record<string, Atlas>
  clock: SharedValue<number>
}) => {
  const size = (thing.w / 100) * width
  const atlas = atlases[thing.n]
  const height = atlas ? (size * atlas[1]) / atlas[0] : size
  const { length, xs, ys } = walkTable(thing.segment)
  const steps = xs.length - 1
  // Its own stride sets the pace, so the feet do not slide.
  const duration = atlas ? length / (size * (atlas[5] ?? 0.35)) : 17
  const late = (thing.order * 5) % 17
  const shown = useFadeIn()
  const style = useAnimatedStyle(() => {
    const t = ((clock.get() + late) % duration) / duration
    const along = Math.min(1, t / 0.96) * steps
    const index = Math.min(steps - 1, Math.floor(along))
    const rest = along - index
    const x = xs[index] + (xs[index + 1] - xs[index]) * rest
    const y = ys[index] + (ys[index + 1] - ys[index]) * rest
    const grown = t < 0.05 ? t / 0.05 : t > 0.91 ? Math.max(0, (0.96 - t) / 0.05) : 1
    const step = atlas ? 0 : Math.sin(clock.get() * 6) * 2 - 2
    return {
      opacity: shown.get(),
      transform: [
        { translateX: x - size / 2 },
        { translateY: y - height / 2 - size * 0.3 + step },
        { scale: 0.3 + 0.7 * grown },
      ],
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: 0, top: 0, width: size, height }, style]}
    >
      <Shadow width={size} />
      <Drawing
        name={thing.n}
        width={size}
        atlases={atlases}
        clock={clock}
        phase={thing.order * 3}
        mirrored={thing.segment.to.x < thing.segment.from.x}
      />
    </Animated.View>
  )
}

/** Something that lives beside the path: it rocks, shines, or crosses the sky. */
const Beside = ({
  thing,
  width,
  scale,
  atlases,
  clock,
}: {
  thing: PathThing
  width: number
  scale: number
  atlases: Record<string, Atlas>
  clock: SharedValue<number>
}) => {
  const size = (thing.w / 100) * width
  const move = thing.m
  const late = thing.order * 1.7
  const shown = useFadeIn()
  const style = useAnimatedStyle(() => {
    const now = clock.get() + late
    const opacity = shown.get()
    if (move === 'vol' || move === 'vol2') {
      const back = move === 'vol2'
      const t = (now % (back ? 13 : 16)) / (back ? 13 : 16)
      const x = back ? 1.2 - 1.7 * t : -0.4 + 1.6 * t
      const y = back ? 20 - 70 * t : 30 - 90 * t
      return {
        // It comes and goes in the open sky of a wide page, out of sight on a narrow one.
        opacity: opacity * Math.min(1, t / 0.08, (1 - t) / 0.08),
        transform: [
          { translateX: x * width },
          { translateY: (y + Math.sin(now * 1.2) * 8) * scale },
          { rotate: `${Math.sin(now * 1.2 + 0.8) * 3}deg` },
        ],
      }
    }
    if (move === 'rock')
      return {
        opacity,
        transform: [
          { translateY: Math.cos(now * 0.8) * 3 },
          { rotate: `${Math.sin(now * 0.8) * 4}deg` },
        ],
      }
    if (move === 'luit') return { opacity, transform: [{ scale: 1 + Math.sin(now * 1.3) * 0.055 }] }
    return { opacity, transform: [] }
  })
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: (thing.x / 100) * width,
          top: thing.y - size / 2,
          width: size,
          transformOrigin: ['50%', '90%', 0],
        },
        style,
      ]}
    >
      {!FLYING.test(thing.n) && !FLOATING.test(thing.n) && <Shadow width={size} />}
      <Drawing
        name={thing.n}
        width={size}
        atlases={atlases}
        clock={clock}
        phase={thing.order * 4}
      />
    </Animated.View>
  )
}

/** A cloud above it all, that drifts and slides a little faster than the ground. */
const Cloud = ({
  index,
  y,
  width,
  scrollY,
  viewport,
  clock,
}: {
  index: number
  y: number
  width: number
  scrollY: SharedValue<number>
  viewport: number
  clock: SharedValue<number>
}) => {
  const size = width * (index % 3 ? 0.46 : 0.54)
  const shown = useFadeIn()
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [
      { translateX: width * (0.015 + 0.105 * Math.sin((clock.get() + index * 7) * 0.12)) },
      { translateY: (y - scrollY.get() - viewport / 2) * 0.14 },
    ],
  }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: width * (index % 2 ? -0.14 : 0.62),
          top: y - size / 2,
          width: size,
        },
        style,
      ]}
    >
      <KidsImage
        name={decorPicture(`nuage-${index % 2 ? 'a' : 'b'}`)}
        contentFit="contain"
        contentPosition="top"
        accessible={false}
        style={{ width: size, height: size }}
      />
    </Animated.View>
  )
}

export type KidsPathHandle = { goToPeriod: (index: number) => void }

/**
 * « Le chemin »: the whole Bible as one long painted walk. Only what stands near the screen is
 * mounted: the strip is 13,700 points tall.
 */
const KidsPath = ({
  ref,
  catalog,
  pageWidth,
  viewport,
  isRead,
  readCount,
  current,
  onOpenSeries,
}: {
  ref?: Ref<KidsPathHandle>
  catalog: KidsCatalog
  pageWidth: number
  viewport: number
  isRead: (story: KidsStory) => boolean
  readCount: (series: KidsSeries) => number
  /** The series of the next story to read. */
  current: KidsSeries
  onOpenSeries: (series: KidsSeries) => void
}) => {
  const { t } = useTranslation()
  const header = usePageBarRoom()
  const width = pageWidth > PATH_FILLS ? PATH_WIDTH : pageWidth
  const side = (pageWidth - width) / 2
  const layout: KidsPathLayout = layoutPath(catalog, width)
  const { scale, medallion: size } = layout
  const scrollRef = useAnimatedRef<Animated.ScrollView>()
  const clock = useKidsClock()

  // A reader who has begun finds the place where they are.
  const furthest = Math.max(0, layout.height - viewport)
  const here = layout.stops.find(({ series }) => series === current)
  const start =
    here && here !== layout.stops[0] ? Math.min(furthest, Math.max(0, here.y - viewport / 2)) : 0
  const placed = useRef(false)
  const scrollY = useSharedValue(start)

  // What stands ready: around the screen and, during a jump, around the place it leads to. Nothing
  // is mounted for the places a jump only flies over.
  const [ready, setReady] = useState<{ chunk: number; jump?: { y: number }; moved: boolean }>(
    () => ({ chunk: Math.floor(start / CHUNK), moved: false })
  )
  const flying = useSharedValue(NOT_FLYING)
  /** A jump that has not left yet: the place it leads to is being mounted. */
  const preparing = useSharedValue(false)
  const moveTo = (chunk: number, landed: boolean) =>
    setReady(before =>
      before.chunk === chunk && !(landed && before.jump)
        ? before
        : { chunk, jump: landed ? undefined : before.jump, moved: true }
    )
  const land = () => {
    'worklet'
    flying.set(NOT_FLYING)
  }
  const onScroll = useAnimatedScrollHandler({
    onScroll: event => {
      const { y } = event.contentOffset
      scrollY.set(y)
      if (flying.get() !== NOT_FLYING && Math.abs(y - flying.get()) < 1) land()
    },
    // A finger that takes over ends the jump wherever it is.
    onBeginDrag: land,
    onMomentumEnd: land,
  })
  useAnimatedReaction(
    () => (flying.get() === NOT_FLYING ? Math.max(0, Math.floor(scrollY.get() / CHUNK)) : null),
    (next, previous) => {
      if (next !== null && next !== previous) scheduleOnRN(moveTo, next, previous === null)
    }
  )
  const around = readyAround(ready.chunk, viewport)
  const ahead = ready.jump ? readyAround(Math.floor(ready.jump.y / CHUNK), viewport) : around
  const near = (top: number, bottom = top, further = 0) =>
    [around, ahead].some(({ from, to }) => bottom > from - further && top < to + further)

  // The loader turns when the screen shows a place that is not mounted yet. It is decided away
  // from React, which is the one being waited for.
  const mounted = useSharedValue([around, ahead])
  const { from: aroundFrom, to: aroundTo } = around
  const { from: aheadFrom, to: aheadTo } = ahead
  useEffect(() => {
    mounted.set([
      { from: aroundFrom, to: aroundTo },
      { from: aheadFrom, to: aheadTo },
    ])
  }, [mounted, aroundFrom, aroundTo, aheadFrom, aheadTo])
  const waiting = useDerivedValue(() => {
    if (flying.get() !== NOT_FLYING) return preparing.get()
    const top = Math.min(furthest, Math.max(0, scrollY.get()))
    return !mounted.get().some(({ from, to }) => top >= from && top + viewport <= to)
  })

  // Another width moves the whole path: the reader keeps the place they were looking at.
  const laid = useRef(layout.height)
  useEffect(() => {
    const ratio = layout.height / laid.current
    laid.current = layout.height
    if (ratio === 1) return
    const y = (scrollY.get() + viewport / 2) * ratio - viewport / 2
    scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each width
  }, [layout.height])

  // The ground's own colour shows while a slice is on its way.
  const heights = [layout.heroHeight, ...layout.stops.map(({ y }) => y)]
  const colors = [SKY, ...layout.stops.map(({ color }) => color)]
  const ground = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(scrollY.get() + viewport / 2, heights, colors),
  }))

  const goTo = (y: number) =>
    scheduleOnUI(() => {
      'worklet'
      scrollTo(scrollRef, 0, Math.max(0, y), true)
    })
  const handle = {
    goToPeriod: (index: number) => {
      const y = Math.min(furthest, Math.max(0, layout.signs[index].y - 150))
      if (y > around.from && y + viewport < around.to) return goTo(y)
      flying.set(y)
      preparing.set(true)
      setReady(before => ({ ...before, jump: { y }, moved: true }))
    },
  }
  // A jump leaves once the place it leads to is there.
  const { jump } = ready
  useEffect(() => {
    if (!jump) return
    preparing.set(false)
    goTo(jump.y)
    const timer = setTimeout(() => flying.set(NOT_FLYING), JUMP_LIMIT)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one departure for each jump
  }, [jump])
  // The list keeps the path's handle, and a new width moves every sign.
  useEffect(() => {
    if (typeof ref === 'function') ref(handle)
    else if (ref) ref.current = handle
  })

  // Once the page has opened, the rest of the path comes to the disk with the lands of its series,
  // so scrolling and opening one only read it.
  useEffect(() => {
    const timer = setTimeout(() => {
      prefetchKids([
        ...Array.from({ length: SLICE_COUNT }, (_, index) => slicePicture(index)),
        ...catalog.series.map(({ stories }) => coverPicture(stories[0].id)),
        ...new Set(catalog.series.map(({ background }) => decorPicture(background))),
      ])
      // Then what this device keeps: the path and the covers, and the series asked for.
      void syncKidsFiles()
    }, 1200)
    return () => clearTimeout(timer)
  }, [catalog])

  return (
    <FadesIn value={ready.moved}>
      <Animated.View style={[{ flex: 1 }, ground]}>
        {/* At its top, a finger pulling down closes the section. */}
        <Transition.ScrollView
          // The library types its ref too narrowly.
          ref={scrollRef as unknown as Ref<never>}
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never"
          onLayout={() => {
            if (placed.current) return
            placed.current = true
            if (start > 0) scrollRef.current?.scrollTo({ y: start, animated: false })
          }}
        >
          {/* The page scrolls over its whole width, the painting in its middle. */}
          <View style={{ height: layout.height, overflow: 'hidden', paddingHorizontal: side }}>
            <View style={{ width, height: layout.height }}>
              {side > 0 && (
                <KidsSurroundings slices={layout.slices} width={width} side={side} near={near} />
              )}
              {/* The whole path, small, always there: however fast the reader scrolls, it is painted. */}
              {!side && layout.slices.map(slice => <KidsSlice key={slice.index} low {...slice} />)}
              {layout.slices
                .filter(slice => near(slice.y, slice.y + slice.height, SLICE_MARGIN - MARGIN))
                .map(slice =>
                  side ? (
                    <View key={slice.index} style={{ position: 'absolute', left: 0, top: slice.y }}>
                      <KidsMelt
                        melt={MELT}
                        painting={width}
                        width={width}
                        height={slice.height + 1}
                      >
                        <KidsSlice {...slice} y={0} />
                      </KidsMelt>
                    </View>
                  ) : (
                    <KidsSlice key={slice.index} {...slice} />
                  )
                )}
              {catalog.scenery.loops.map(([name, mirrored, x, y, w, h], index) => {
                if (!near(y * scale, (y + h) * scale, MOVING_MARGIN - MARGIN)) return null
                const place = { left: x * scale, width: w * scale, height: h * scale }
                const loop = (
                  <AtlasLoop
                    name={name}
                    atlas={catalog.scenery.atlas[name]}
                    width={place.width}
                    height={place.height}
                    clock={clock}
                    mirrored={!!mirrored}
                  />
                )
                // What moves in the painting melts with it.
                const melts =
                  side > 0 && (place.left < MELT || place.left + place.width > width - MELT)
                return (
                  <FadeIn key={`${name}-${index}`} style={{ left: place.left, top: y * scale }}>
                    {melts ? (
                      <KidsMelt melt={MELT} painting={width} {...place}>
                        {loop}
                      </KidsMelt>
                    ) : (
                      loop
                    )}
                  </FadeIn>
                )
              })}
              {layout.segments.map((segment, index) =>
                near(segment.from.y, segment.to.y) ? (
                  <Stretch
                    key={segment.series?.key ?? `in-${index}`}
                    segment={segment}
                    width={width}
                    scale={scale}
                    isRead={isRead}
                  />
                ) : null
              )}
              <Box
                className="absolute left-0 right-0"
                style={{
                  top: header.bottom + 14,
                  paddingLeft: 20 + header.left,
                  paddingRight: 20 + header.right,
                }}
                pointerEvents="none"
              >
                <View accessible accessibilityRole="header" accessibilityLabel="Bible Strong Kids">
                  <KidsLogo stacked size={36} />
                </View>
              </Box>
              {layout.things.map(thing => {
                const Thing = thing.m === 'va' ? Walker : Beside
                return near(thing.segment.from.y, thing.segment.to.y, MOVING_MARGIN - MARGIN) ? (
                  <Thing
                    key={thing.key}
                    thing={thing}
                    width={width}
                    scale={scale}
                    atlases={catalog.scenery.atlas}
                    clock={clock}
                  />
                ) : null
              })}
              {layout.stops.map(stop =>
                near(stop.y - size, stop.y + size) ? (
                  <StopMedallion
                    key={stop.series.key}
                    stop={stop}
                    read={readCount(stop.series)}
                    current={stop.series === current}
                    size={size}
                    scrollY={scrollY}
                    viewport={viewport}
                    clock={clock}
                    onPress={() => onOpenSeries(stop.series)}
                  />
                ) : null
              )}
              {layout.stops.map(stop =>
                near(stop.y - size, stop.y + size) ? (
                  <StopName
                    key={stop.series.key}
                    stop={stop}
                    read={readCount(stop.series)}
                    width={width}
                    size={size}
                    onPress={() => onOpenSeries(stop.series)}
                  />
                ) : null
              )}
              {layout.signs.map(({ index, x, y }) =>
                near(y - 60, y + 80) ? (
                  <FadeIn
                    key={index}
                    style={{
                      left: x - width / 2,
                      width,
                      top: y - 60,
                      height: 120,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <WoodenSign
                      title={catalog.periods[index].title}
                      subtitle={catalog.periods[index].subtitle}
                      maxWidth={width * (index === 0 ? 0.72 : 0.84)}
                      scale={signScale(scale)}
                    />
                  </FadeIn>
                ) : null
              )}
              <Box
                className="absolute left-0 right-0 px-[30px]"
                style={{ top: layout.end + 98 * scale }}
              >
                <KidsText face="heavy" size={28} className="text-center">
                  {t('kids.pathEnd')}
                </KidsText>
              </Box>
              {/* Last, over the path, its medallions and its signs: taps go through them. */}
              {layout.clouds.map((y, index) =>
                near(y - width * 0.3, y + width * 0.3) ? (
                  <Cloud
                    key={index}
                    index={index}
                    y={y}
                    width={width}
                    scrollY={scrollY}
                    viewport={viewport}
                    clock={clock}
                  />
                ) : null
              )}
            </View>
          </View>
        </Transition.ScrollView>
        <KidsPathLoader waiting={waiting} />
      </Animated.View>
    </FadesIn>
  )
}

export default KidsPath
