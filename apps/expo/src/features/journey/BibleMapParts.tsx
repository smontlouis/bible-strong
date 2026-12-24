import { Fragment, type ReactNode, useEffect, useState } from 'react'
import { AccessibilityInfo, Pressable } from 'react-native'
import Animated, { FadeIn, type SharedValue, useAnimatedStyle } from 'react-native-reanimated'

import Box, { HStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { radii } from '~common/ui/surfaces'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'

import {
  type BibleMapLayout,
  type BookLine,
  type ChapterReading,
  LABEL_LINE,
  type SectionLayout,
  LABEL_WIDTH,
  OPEN_HEADER,
  ROW_PADDING,
  TILE_GAP,
  TITLE_HEIGHT,
  CELL,
} from './bibleMapLayout'
import { lerp } from './bibleMapMotion'

export type MapColors = {
  read: string
  /** A chapter only read outside the app. */
  elsewhere: string
  unread: string
  unreadNumber: string
  reverse: string
  text: string
  grey: string
  separator: string
  surface: string
}

/** The colour of a chapter's square, and of its number once the book is opened. */
export const fillOf = (colors: MapColors, { read, elsewhere }: ChapterReading) => {
  'worklet'
  return read ? colors.read : elsewhere ? colors.elsewhere : colors.unread
}
export const numberColorOf = (colors: MapColors, { read, elsewhere }: ChapterReading) => {
  'worklet'
  return read ? colors.reverse : elsewhere ? colors.text : colors.unreadNumber
}

/**
 * The ring of a chapter marked for the day chosen, in the reading's colour inside its tile. On a
 * chapter read in the app, of the same colour, a line of the card's background sets it apart.
 */
export const RING = 2
export const RING_GAP = 1.5

/** What is written for a book: its short name on its line, its name and count once opened. */
export type MapBookText = {
  abbreviation: string
  name: string
  count: string
  finished: boolean
  /** What the screen reader says of the book's line. */
  label: string
}

export type BibleMapGridProps = {
  layout: BibleMapLayout
  titles: Record<string, { title: string; count: string }>
  books: Record<number, MapBookText>
  chapterLabel: (book: number, chapter: number) => string
  colors: MapColors
  onToggle: (book: number) => void
  onOpenChapter: (book: number, chapter: number) => void
  /** While the reader marks chapters: the opened book's own action, left of its count. */
  bookAction?: BookAction
}

export type BookAction = { label: string; onPress: () => void }

/** A chapter square is a mark, drawn at half the radius of a mark at CELL; larger, it rounds more. */
export const CELL_RADIUS = radii.mark / 2
export const radiusOf = (size: number) => {
  'worklet'
  return (size * CELL_RADIUS) / CELL
}

/** Whether VoiceOver or TalkBack is on, kept up to date. */
export const useScreenReaderEnabled = () => {
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    let live = true
    void AccessibilityInfo.isScreenReaderEnabled().then(value => {
      if (live) setEnabled(value)
    })
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setEnabled)
    return () => {
      live = false
      subscription.remove()
    }
  }, [])
  return enabled
}

/**
 * Where the frame's pieces are at the start and at the end of a move: the grid's height, each
 * Testament's title and card. Plain numbers, read on the UI thread.
 */
export type FrameScene = {
  height: [number, number]
  sections: { title: [number, number]; top: [number, number]; height: [number, number] }[]
}

export const frameScene = (from: BibleMapLayout, to: BibleMapLayout): FrameScene => ({
  height: [from.height, to.height],
  sections: to.sections.map((section, index) => {
    const start = from.sections[index] ?? section
    return {
      title: [start.titleTop, section.titleTop],
      top: [start.card.y, section.card.y],
      height: [start.card.height, section.card.height],
    }
  }),
})

/** The grid's scene, read only for its frame: any shared value holding one. */
type FrameMotion = {
  scene: { get: () => { frame: FrameScene } }
  progress: SharedValue<number>
}

/**
 * Where a piece of the frame is: as the layout puts it, or on its way during a move. `section` is
 * the Testament's index, or -1 for the whole grid's height.
 */
const useFramePlace = (
  motion: FrameMotion | undefined,
  section: number,
  piece: 'title' | 'top' | 'height',
  key: 'top' | 'height',
  fallback: number
) =>
  useAnimatedStyle(() => {
    if (!motion) return { [key]: fallback }
    const frame = motion.scene.get().frame
    const ends = section < 0 ? frame.height : frame.sections[section]?.[piece]
    return { [key]: ends ? lerp(ends[0], ends[1], motion.progress.get()) : fallback }
  })

/** A Testament's title and card, gliding as a book opens or closes above them. */
const SectionFrame = ({
  section,
  index,
  motion,
  title,
}: {
  section: SectionLayout
  index: number
  motion?: FrameMotion
  title?: { title: string; count: string }
}) => {
  const titleStyle = useFramePlace(motion, index, 'title', 'top', section.titleTop)
  const topStyle = useFramePlace(motion, index, 'top', 'top', section.card.y)
  const heightStyle = useFramePlace(motion, index, 'height', 'height', section.card.height)
  return (
    <>
      <Animated.View
        style={[{ position: 'absolute', left: 0, right: 0, height: TITLE_HEIGHT }, titleStyle]}
      >
        <HStack className="justify-between items-center px-[4px]" style={{ height: TITLE_HEIGHT }}>
          <Text className="text-[13px] text-grey" style={{ lineHeight: TITLE_HEIGHT }}>
            {title?.title}
          </Text>
          <Text
            className="text-[13px] text-grey"
            style={{ lineHeight: TITLE_HEIGHT, fontVariant: ['tabular-nums'] }}
          >
            {title?.count}
          </Text>
        </HStack>
      </Animated.View>
      <Animated.View
        style={[
          { position: 'absolute', left: section.card.x, width: section.card.width },
          topStyle,
          heightStyle,
        ]}
      >
        <Card style={{ flex: 1 }} />
      </Animated.View>
    </>
  )
}

/**
 * What the grid stands on: its height, a card per Testament and the Testament's title above it,
 * all placed by the layout, so the drawing lands on them exactly. On a phone they glide with the
 * drawing while a book opens or closes (`scene`, `progress`, the UI thread's).
 */
export const BibleMapFrame = ({
  layout,
  scene,
  progress,
  titles,
  children,
}: {
  layout: BibleMapLayout
  scene?: FrameMotion['scene']
  progress?: SharedValue<number>
  titles: BibleMapGridProps['titles']
  children: ReactNode
}) => {
  const motion = scene && progress ? { scene, progress } : undefined
  const heightStyle = useFramePlace(motion, -1, 'height', 'height', layout.height)
  return (
    <Animated.View style={heightStyle}>
      {layout.sections.map((section, index) => (
        <SectionFrame
          key={section.key}
          section={section}
          index={index}
          motion={motion}
          title={titles[section.key]}
        />
      ))}
      {children}
    </Animated.View>
  )
}

/** A closed book's short name, on its first line of squares. */
export const BookAbbreviation = ({
  text,
  colors,
  cell,
}: {
  text: MapBookText
  colors: MapColors
  cell: number
}) => (
  <Box
    style={{ position: 'absolute', left: ROW_PADDING, top: 0, width: LABEL_WIDTH, height: cell }}
  >
    <Text
      className="text-[12px] font-semibold"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: (cell - LABEL_LINE) / 2,
        lineHeight: LABEL_LINE,
        color: text.finished ? colors.text : colors.grey,
      }}
      numberOfLines={1}
    >
      {text.abbreviation}
    </Text>
  </Box>
)

/** The opened book's line: its name, then how many of its chapters are read and a chevron. */
export const OpenBookHeader = ({ text }: { text: MapBookText }) => (
  <HStack
    className="items-center justify-between gap-[8px] px-[14px] pt-[8px] pb-[6px]"
    style={{ height: OPEN_HEADER }}
  >
    <Text className="text-[14px] font-semibold">{text.name}</Text>
    <HStack className="items-center gap-[4px]">
      <Text className="text-[12px] text-grey" style={{ fontVariant: ['tabular-nums'] }}>
        {text.count}
      </Text>
      <FeatherIcon name="chevron-up" size={14} color="grey" />
    </HStack>
  </HStack>
)

/** The room the opened book's count and chevron take, right of its action. */
const COUNT_ROOM = 76

/**
 * The opened book's action (« Tout le livre »), over its line: a view on a phone too, shown once
 * the book is open.
 */
export const OpenBookAction = ({
  layout,
  action,
}: {
  layout: BibleMapLayout
  action?: BookAction
}) => {
  const line = layout.sections.flatMap(section => section.lines).find(item => item.open)
  if (!line || !action) return null
  return (
    <Animated.View
      key={line.book.id}
      entering={FadeIn.delay(250).duration(200)}
      style={{
        position: 'absolute',
        right: ROW_PADDING + COUNT_ROOM,
        top: line.hit.y,
        height: OPEN_HEADER,
      }}
    >
      <Pressable
        accessibilityRole="button"
        onPress={action.onPress}
        hitSlop={8}
        style={({ pressed }) => ({ paddingTop: 8, opacity: pressed ? 0.6 : 1 })}
      >
        <Text className="text-[13px] font-semibold text-link" style={{ lineHeight: 17 }}>
          {action.label}
        </Text>
      </Pressable>
    </Animated.View>
  )
}

/**
 * The books and the opened book's chapters as buttons, where the layout puts them. On the Web they
 * draw themselves (`render`); on a phone they stay empty and exist only for the screen reader, the
 * picture showing what they say.
 */
export const BibleMapTargets = ({
  layout,
  books,
  chapterLabel,
  onToggle,
  onOpenChapter,
  renderLine,
  renderTile,
}: Pick<BibleMapGridProps, 'layout' | 'books' | 'chapterLabel' | 'onToggle' | 'onOpenChapter'> & {
  renderLine?: (line: BookLine) => ReactNode
  renderTile?: (tile: BookLine['tiles'][number]) => ReactNode
}) =>
  layout.sections.flatMap(section =>
    section.lines.map(line => (
      <Fragment key={line.book.id}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: line.open }}
          accessibilityLabel={books[line.book.id]?.label}
          onPress={() => onToggle(line.book.id)}
          style={({ pressed }) => ({
            position: 'absolute',
            left: line.hit.x,
            top: line.hit.y,
            width: line.hit.width,
            height: line.hit.height,
            opacity: renderLine && pressed ? 0.7 : 1,
          })}
        >
          {renderLine?.(line)}
        </Pressable>
        {line.tiles.map(tile => (
          <Pressable
            key={tile.chapter}
            accessibilityRole="button"
            accessibilityLabel={chapterLabel(line.book.id, tile.chapter)}
            accessibilityState={tile.ringed ? { selected: true } : undefined}
            onPress={() => onOpenChapter(line.book.id, tile.chapter)}
            // Half the gap on each side: every point of the grid lands on a chapter.
            hitSlop={TILE_GAP / 2}
            style={({ pressed }) => ({
              position: 'absolute',
              left: tile.x,
              top: tile.y,
              width: tile.width,
              height: tile.height,
              opacity: renderTile && pressed ? 0.7 : 1,
            })}
          >
            {renderTile?.(tile)}
          </Pressable>
        ))}
      </Fragment>
    ))
  )
