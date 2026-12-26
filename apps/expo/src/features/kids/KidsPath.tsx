// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { Image } from 'expo-image'
import { useEffect, useRef, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'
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
  type SharedValue,
} from 'react-native-reanimated'
import Transition from 'react-native-screen-transitions'
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets'
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg'

import Box from '~common/ui/Box'

import AtlasLoop from './AtlasLoop'
import type { Atlas, KidsCatalog, KidsSeries, KidsStory } from './kidsCatalog'
import { coverPicture, decorPicture, slicePicture } from './kidsConfig'
import {
  layoutPath,
  SLICE_COUNT,
  segmentCurve,
  signScale,
  walkTable,
  type KidsPathLayout,
  type PathSegment,
  type PathStop,
  type PathThing,
} from './kidsPath'
import { KIDS } from './kidsTheme'
import { seriesBoundary } from './kidsTransition'
import { KidsPicture, KidsText, WoodenSign } from './KidsUi'
import { useKidsClock } from './useKidsClock'
import { useKidsHeader } from './useKidsHeader'

/** How far past the screen the scenery stands ready, and how often that is looked at. */
const MARGIN = 700
/** The painting itself is asked for from further away: it takes the longest to come. */
const SLICE_MARGIN = 1500
const CHUNK = 350
/** The sky of the opening picture. */
const SKY = '#fee2b9'
/** Atlases of the things beside the path; the others are single pictures that sway. */
const FLYING = /colombe|corbeau|etoile|nuage/
const FLOATING = /barque|voilier|poisson/

const Slice = ({
  index,
  y,
  height,
  low = false,
}: {
  index: number
  y: number
  height: number
  low?: boolean
}) => (
  <Image
    source={{ uri: slicePicture(index, low) }}
    contentFit="fill"
    priority={low ? 'high' : 'normal'}
    transition={low ? 0 : 120}
    accessible={false}
    // A point of overlap, so no line shows between two slices.
    style={{ position: 'absolute', left: 0, right: 0, top: y, height: height + 1 }}
  />
)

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
  const top = segment.from.y - 30 * scale
  const height = segment.to.y - segment.from.y + 60 * scale
  const curve = segmentCurve(segment, top)
  const line = { fill: 'none' as const, strokeLinecap: 'round' as const }
  return (
    <Svg
      width={width}
      height={height}
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top }}
    >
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
        const lit = isRead(story)
        const { x, y } = segment.lanterns[index]
        return (
          <G key={story.id} x={x} y={y - top}>
            {lit && <Circle r={11 * scale} fill={KIDS.gold} opacity={0.45} />}
            <Circle
              r={5.5 * scale}
              fill={lit ? KIDS.gold : KIDS.paper}
              stroke={lit ? '#c9760c' : '#a88a5c'}
              strokeWidth={2}
            />
          </G>
        )
      })}
    </Svg>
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
  // A number, not the stop: a worklet cannot carry the series and its stories, which name each other.
  const { y } = stop
  const near = useDerivedValue(() => y > scrollY.get() + 60 && y < scrollY.get() + viewport - 90)
  // It settles in as it comes on screen.
  const settle = useDerivedValue(() =>
    withSpring(near.get() ? 1 : 0.84, { damping: 11, stiffness: 150, mass: 0.9 })
  )
  const style = useAnimatedStyle(() => ({ transform: [{ scale: settle.get() * press.get() }] }))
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
            uri={coverPicture(stop.series.stories[0].id)}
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
  const [height, setHeight] = useState(62)
  const left = stop.x < width / 2
  const gap = size / 2 + 6
  return (
    <Pressable
      importantForAccessibility="no"
      accessibilityElementsHidden
      onPress={onPress}
      onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
      style={[
        {
          position: 'absolute',
          top: stop.y - height / 2,
          maxWidth: Math.min(width - size - 56, 270),
          backgroundColor: KIDS.paper,
          borderRadius: 18,
          paddingHorizontal: 14,
          paddingTop: 9,
          paddingBottom: 10,
          boxShadow: '0px 3px 0px rgba(58, 35, 11, 0.13)',
        },
        left ? { left: stop.x + gap } : { right: width - stop.x + gap },
      ]}
    >
      <KidsText face="title" size={18}>
        {stop.series.title}
      </KidsText>
      <KidsText size={14} color={KIDS.soft} className="mt-[2px]">
        {t('kids.stories', { count: stop.series.stories.length })}
        {read > 0 && ` · ${t('kids.readShort', { count: read })}`}
      </KidsText>
    </Pressable>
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
    <Image
      source={{ uri: decorPicture(name) }}
      contentFit="contain"
      contentPosition="bottom"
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
      borderRadius: width,
      backgroundColor: 'rgba(42, 26, 10, 0.18)',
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
  const style = useAnimatedStyle(() => {
    const now = clock.get() + late
    if (move === 'vol' || move === 'vol2') {
      const back = move === 'vol2'
      const t = (now % (back ? 13 : 16)) / (back ? 13 : 16)
      const x = back ? 1.2 - 1.7 * t : -0.4 + 1.6 * t
      const y = back ? 20 - 70 * t : 30 - 90 * t
      return {
        transform: [
          { translateX: x * width },
          { translateY: (y + Math.sin(now * 1.2) * 8) * scale },
          { rotate: `${Math.sin(now * 1.2 + 0.8) * 3}deg` },
        ],
      }
    }
    if (move === 'rock')
      return {
        transform: [
          { translateY: Math.cos(now * 0.8) * 3 },
          { rotate: `${Math.sin(now * 0.8) * 4}deg` },
        ],
      }
    if (move === 'luit') return { transform: [{ scale: 1 + Math.sin(now * 1.3) * 0.055 }] }
    return { transform: [] }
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
  const style = useAnimatedStyle(() => ({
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
      <Image
        source={{ uri: decorPicture(`nuage-${index % 2 ? 'a' : 'b'}`) }}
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
  width,
  viewport,
  isRead,
  readCount,
  current,
  onOpenSeries,
}: {
  ref?: Ref<KidsPathHandle>
  catalog: KidsCatalog
  width: number
  viewport: number
  isRead: (story: KidsStory) => boolean
  readCount: (series: KidsSeries) => number
  /** The series of the next story to read. */
  current: KidsSeries
  onOpenSeries: (series: KidsSeries) => void
}) => {
  const { t } = useTranslation()
  const header = useKidsHeader()
  const layout: KidsPathLayout = layoutPath(catalog, width)
  const { scale, medallion: size } = layout
  const scrollRef = useAnimatedRef<Animated.ScrollView>()
  const scrollY = useSharedValue(0)
  const clock = useKidsClock()
  const [chunk, setChunk] = useState(0)
  const onScroll = useAnimatedScrollHandler(event => {
    scrollY.set(event.contentOffset.y)
  })
  useAnimatedReaction(
    () => Math.max(0, Math.floor(scrollY.get() / CHUNK)),
    (next, previous) => {
      if (next !== previous) scheduleOnRN(setChunk, next)
    }
  )
  const from = chunk * CHUNK - MARGIN
  const to = (chunk + 1) * CHUNK + viewport + MARGIN
  const near = (top: number, bottom = top, further = 0) =>
    bottom > from - further && top < to + further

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
  const handle = { goToPeriod: (index: number) => goTo(layout.signs[index].y - 150) }
  // The list keeps the path's handle, and a new width moves every sign.
  useEffect(() => {
    if (typeof ref === 'function') ref(handle)
    else if (ref) ref.current = handle
  })

  // Once the page has opened, the rest of the path comes to the disk, so scrolling only reads it.
  useEffect(() => {
    const timer = setTimeout(() => {
      void Image.prefetch(
        [
          ...Array.from({ length: SLICE_COUNT }, (_, index) => slicePicture(index)),
          ...catalog.series.map(({ stories }) => coverPicture(stories[0].id)),
        ],
        'disk'
      )
    }, 1200)
    return () => clearTimeout(timer)
  }, [catalog])

  // A reader who has begun finds the place where they are.
  const placed = useRef(false)
  const here = layout.stops.find(({ series }) => series === current)
  const start = here && here !== layout.stops[0] ? here.y - viewport / 2 : 0

  return (
    <Animated.View style={[{ flex: 1 }, ground]}>
      <Animated.ScrollView
        ref={scrollRef}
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
        <View style={{ width, height: layout.height, overflow: 'hidden' }}>
          {/* The whole path, small, always there: however fast the reader scrolls, it is painted. */}
          {layout.slices.map(slice => (
            <Slice key={slice.index} low {...slice} />
          ))}
          {layout.slices
            .filter(slice => near(slice.y, slice.y + slice.height, SLICE_MARGIN - MARGIN))
            .map(slice => (
              <Slice key={slice.index} {...slice} />
            ))}
          {catalog.raw.loops.map(([name, mirrored, x, y, w, h], index) =>
            near(y * scale, (y + h) * scale) ? (
              <View
                key={`${name}-${index}`}
                pointerEvents="none"
                style={{ position: 'absolute', left: x * scale, top: y * scale }}
              >
                <AtlasLoop
                  name={name}
                  atlas={catalog.raw.atlas[name]}
                  width={w * scale}
                  height={h * scale}
                  clock={clock}
                  mirrored={!!mirrored}
                />
              </View>
            ) : null
          )}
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
            <KidsText accessibilityRole="header" face="heavy" size={39} className="text-center">
              Bible Strong Kids
            </KidsText>
            <KidsText size={17} line={1.35} className="text-center mt-[6px]">
              {t('kids.pathIntro')}
            </KidsText>
          </Box>
          {layout.things.map(thing => {
            const Thing = thing.m === 'va' ? Walker : Beside
            return near(thing.segment.from.y, thing.segment.to.y) ? (
              <Thing
                key={thing.key}
                thing={thing}
                width={width}
                scale={scale}
                atlases={catalog.raw.atlas}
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
              <View
                key={index}
                pointerEvents="none"
                style={{
                  position: 'absolute',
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
              </View>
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
      </Animated.ScrollView>
    </Animated.View>
  )
}

export default KidsPath
