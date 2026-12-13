import { Fragment, type ReactNode, useEffect, useState } from 'react'
import { AccessibilityInfo, Pressable } from 'react-native'

import Box, { HStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { radii } from '~common/ui/surfaces'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'

import {
  type BibleMapLayout,
  type BookLine,
  LABEL_LINE,
  LABEL_WIDTH,
  OPEN_HEADER,
  ROW_PADDING,
  TILE,
  TILE_GAP,
  TITLE_HEIGHT,
  CELL,
} from './bibleMapLayout'

export type MapColors = {
  read: string
  unread: string
  unreadNumber: string
  reverse: string
  text: string
  grey: string
  separator: string
  surface: string
}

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
}

/** A chapter square is a mark, drawn at half the radius of a mark; a tile is the same, larger. */
export const CELL_RADIUS = radii.mark / 2
export const TILE_RADIUS = (TILE * CELL_RADIUS) / CELL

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
 * What the grid stands on: its height, a card per Testament and the Testament's title above it,
 * all placed by the layout, so the drawing lands on them exactly.
 */
export const BibleMapFrame = ({
  layout,
  titles,
  children,
}: {
  layout: BibleMapLayout
  titles: BibleMapGridProps['titles']
  children: ReactNode
}) => (
  <Box style={{ height: layout.height }}>
    {layout.sections.map(section => (
      <Fragment key={section.key}>
        <HStack
          className="justify-between items-center px-[4px]"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: section.titleTop,
            height: TITLE_HEIGHT,
          }}
        >
          <Text className="text-[13px] text-grey" style={{ lineHeight: TITLE_HEIGHT }}>
            {titles[section.key]?.title}
          </Text>
          <Text
            className="text-[13px] text-grey"
            style={{ lineHeight: TITLE_HEIGHT, fontVariant: ['tabular-nums'] }}
          >
            {titles[section.key]?.count}
          </Text>
        </HStack>
        <Card
          style={{
            position: 'absolute',
            left: section.card.x,
            top: section.card.y,
            width: section.card.width,
            height: section.card.height,
          }}
        />
      </Fragment>
    ))}
    {children}
  </Box>
)

/** A closed book's short name, on its first line of squares. */
export const BookAbbreviation = ({ text, colors }: { text: MapBookText; colors: MapColors }) => (
  <Box
    style={{ position: 'absolute', left: ROW_PADDING, top: 0, width: LABEL_WIDTH, height: CELL }}
  >
    <Text
      className="text-[12px] font-semibold"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: -(LABEL_LINE - CELL) / 2,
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
