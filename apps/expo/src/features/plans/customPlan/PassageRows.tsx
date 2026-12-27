import * as Haptics from 'expo-haptics'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, type ScrollView, type View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  measure,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useScrollOffset,
  useSharedValue,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { getBiblePart, getBiblePartColors } from '~themes/bibleBookColors'
import { useTheme } from '~themes/ThemeProvider'
import type { PlanLine } from './composition'

const ROW_HEIGHT = 56
const ROW_GAP = 8
const ROW_STEP = ROW_HEIGHT + ROW_GAP
/** How near an edge of the page a dragged row starts scrolling it, and how fast, in points. */
const EDGE = 64
const SCROLL_SPEED = 9

export type RowText = { name: string; time: string }

/** What the lists of a page share: the page a dragged row scrolls. */
export type DragPage = {
  scrollRef: AnimatedRef<ScrollView>
  offset: SharedValue<number>
  contentHeight: SharedValue<number>
  /** Brings what stands at `y` in the window, `height` tall, to the middle of the page. */
  reveal: (y: number, height: number) => void
  /** Points a frame the page scrolls by while a row is held near an edge. */
  speed: SharedValue<number>
}

export const useDragPage = (): DragPage => {
  const scrollRef = useAnimatedRef<ScrollView>()
  const offset = useScrollOffset(scrollRef as never)
  const contentHeight = useSharedValue(0)
  const speed = useSharedValue(0)
  useFrameCallback(() => {
    if (!speed.get()) return
    const page = measure(scrollRef)
    if (!page) return
    const furthest = Math.max(0, contentHeight.get() - page.height)
    const next = Math.max(0, Math.min(furthest, offset.get() + speed.get()))
    if (next !== offset.get()) scrollTo(scrollRef, 0, next, false)
  })
  const reveal = (y: number, height: number) =>
    scrollRef.current?.getNativeScrollRef()?.measureInWindow((_x, top, _width, pageHeight) => {
      const middle = offset.get() + y - top - (pageHeight - height) / 2
      scrollRef.current?.scrollTo({ y: Math.max(0, middle), animated: false })
    })
  return { scrollRef, offset, contentHeight, speed, reveal }
}

/** The face of a row: the colour of its part of the Bible, its passage, its minutes. */
export const PassageRow = ({
  line,
  text,
  onPress,
  onStep,
  highlighted,
  children,
}: {
  line: PlanLine
  text: RowText
  onPress?: () => void
  /** Moves the row a place up (-1) or down (1), for a screen reader. */
  onStep?: (by: -1 | 1) => void
  highlighted?: boolean
  /** The handle. */
  children?: React.ReactNode
}) => {
  const { t } = useTranslation()
  const theme = useTheme()
  return (
    <Box
      className={twMerge(
        'flex-row items-center rounded-[12px] border-continuous bg-surface border-2 border-transparent',
        highlighted && 'border-primary'
      )}
      style={{ height: ROW_HEIGHT }}
    >
      <Link
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole="button"
        accessibilityLabel={`${text.name}, ${text.time}`}
        accessibilityActions={
          onStep && [
            { name: 'moveUp', label: t('customPlan.compose.moveUp') },
            { name: 'moveDown', label: t('customPlan.compose.moveDown') },
          ]
        }
        onAccessibilityAction={event =>
          onStep?.(event.nativeEvent.actionName === 'moveUp' ? -1 : 1)
        }
        className={twMerge(
          'flex-1 self-stretch flex-row items-center gap-[12px] pl-[12px]',
          !children && 'pr-[12px]'
        )}
      >
        <Box
          className="w-[4px] h-[28px] rounded-full"
          style={{ backgroundColor: getBiblePartColors(getBiblePart(line.book), theme).accent }}
        />
        <Text className="flex-1 text-default text-[16px] leading-[20px]" numberOfLines={2}>
          {text.name}
        </Text>
        <Text className="text-grey text-[13px]">{text.time}</Text>
      </Link>
      {children}
    </Box>
  )
}

/** The places after a row moved to another: the rows between slide by one. */
const placesAfterMove = (places: Record<number, number>, id: number, to: number) => {
  'worklet'
  const from = places[id]
  const next: Record<number, number> = {}
  for (const key in places) {
    const place = places[key]
    if (Number(key) === id) next[key] = to
    else if (from < place && place <= to) next[key] = place - 1
    else if (to <= place && place < from) next[key] = place + 1
    else next[key] = place
  }
  return next
}

type HeldRow = { id: number; startTop: number; startOffset: number; moved: number }

/** Where the top of the row held is: moved by the finger and by the page under it. */
const heldTop = (row: HeldRow, offset: number, count: number) => {
  'worklet'
  const top = row.startTop + row.moved + offset - row.startOffset
  return Math.max(0, Math.min((count - 1) * ROW_STEP, top))
}

const DraggableRow = ({
  line,
  index,
  count,
  text,
  page,
  places,
  held,
  onPress,
  onDrop,
}: {
  line: PlanLine
  index: number
  count: number
  text: RowText
  page: DragPage
  /** Each row's place, by id: where it stands, whatever the order React renders it in. */
  places: SharedValue<Record<number, number>>
  /** The row held, and where its top is. */
  held: SharedValue<HeldRow | null>
  onPress: () => void
  onDrop: (id: number, to: number) => void
}) => {
  const reducedMotion = useReducedMotion()
  const { id } = line
  const { scrollRef, offset, speed } = page
  const tick = () => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync()
  }

  // The finger and the page both move the row held.
  useAnimatedReaction(
    () => {
      const row = held.get()
      const top = row?.id === id ? heldTop(row, offset.get(), count) : -ROW_STEP
      return Math.round(top / ROW_STEP)
    },
    to => {
      if (to < 0 || to === places.get()[id]) return
      places.set(placesAfterMove(places.get(), id, to))
      scheduleOnRN(tick)
    }
  )

  const style = useAnimatedStyle(() => {
    const row = held.get()
    if (row?.id === id)
      return {
        transform: [{ translateY: heldTop(row, offset.get(), count) }, { scale: 1.02 }],
        zIndex: 2,
        opacity: 0.94,
      }
    const top = (places.get()[id] ?? index) * ROW_STEP
    return {
      transform: [
        { translateY: withTiming(top, { duration: reducedMotion ? 0 : 160 }) },
        { scale: 1 },
      ],
      zIndex: 0,
      opacity: 1,
    }
  })

  const pan = Gesture.Pan()
    .minDistance(0)
    .onStart(() => {
      held.set({
        id,
        startTop: (places.get()[id] ?? index) * ROW_STEP,
        startOffset: offset.get(),
        moved: 0,
      })
    })
    .onUpdate(event => {
      const row = held.get()
      if (row?.id !== id) return
      held.set({ ...row, moved: event.translationY })
      const frame = measure(scrollRef)
      if (!frame) return
      const above = event.absoluteY - frame.pageY
      speed.set(above < EDGE ? -SCROLL_SPEED : above > frame.height - EDGE ? SCROLL_SPEED : 0)
    })
    .onFinalize(() => {
      speed.set(0)
      if (held.get()?.id !== id) return
      held.set(null)
      scheduleOnRN(onDrop, id, places.get()[id])
    })

  return (
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0 }, style]}>
      <PassageRow
        line={line}
        text={text}
        onPress={onPress}
        onStep={by => {
          const to = index + by
          if (to >= 0 && to < count) onDrop(id, to)
        }}
      >
        <GestureDetector gesture={pan}>
          <Animated.View
            // The row's own actions and « Déplacer ailleurs » move it for a screen reader.
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="w-[48px] h-full items-center justify-center web:cursor-grab"
          >
            <FeatherIcon name="menu" size={18} color="grey" />
          </Animated.View>
        </GestureDetector>
      </PassageRow>
    </Animated.View>
  )
}

/**
 * The passages of one group, put in order by their handles. A row stands where `places` says, not
 * where React renders it: dropping one changes the list without a frame of the old order.
 */
export const PassageRows = ({
  lines,
  textOf,
  page,
  revealId,
  onPress,
  onReorder,
}: {
  lines: readonly PlanLine[]
  textOf: (line: PlanLine) => RowText
  page: DragPage
  /** The row to show when the list comes on screen: one just moved. */
  revealId?: number
  onPress: (line: PlanLine) => void
  onReorder: (id: number, to: number) => void
}) => {
  const order = lines.map(line => line.id).join()
  const places = useSharedValue<Record<number, number>>({})
  const held = useSharedValue<HeldRow | null>(null)
  useLayoutEffect(() => {
    places.set(Object.fromEntries(order.split(',').map((id, index) => [id, index])))
  }, [order, places])
  const list = useRef<View>(null)
  useEffect(() => {
    const index = lines.findIndex(line => line.id === revealId)
    if (index >= 0)
      list.current?.measureInWindow((_x, y) => page.reveal(y + index * ROW_STEP, ROW_HEIGHT))
    // Only as the list opens: a change made in it keeps the page where it is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <Box ref={list} style={{ height: Math.max(0, lines.length * ROW_STEP - ROW_GAP) }}>
      {lines.map((line, index) => (
        <DraggableRow
          key={line.id}
          line={line}
          index={index}
          count={lines.length}
          text={textOf(line)}
          page={page}
          places={places}
          held={held}
          onPress={() => onPress(line)}
          onDrop={(id, to) => {
            if (lines[to]?.id !== id) onReorder(id, to)
          }}
        />
      ))}
    </Box>
  )
}
