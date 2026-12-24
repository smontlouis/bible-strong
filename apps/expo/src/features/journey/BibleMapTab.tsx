import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWindowDimensions } from 'react-native'

import Box, { HStack, VStack } from '~common/ui/Box'
import Button from '~common/ui/Button'
import Card from '~common/ui/Card'
import Text from '~common/ui/Text'
import { useTheme } from '~themes/ThemeProvider'

import BibleMap, {
  BIBLE,
  type BibleCounts,
  countBible,
  TESTAMENT_TOTALS,
  TESTAMENTS,
  useBibleMapColors,
} from './BibleMap'
import { CELL_RADIUS, type MapColors } from './BibleMapParts'
import type { Journey } from './journey'
import { JourneyLegend } from './JourneyLegend'
import { type Mark, MarkShapes } from './MarkShapes'
import { BIBLE_CHAPTERS } from './steps'

const TOTAL = BIBLE_CHAPTERS
/** The line of the summary: one bar per book, as tall as a name line and a half. */
const SPINE_HEIGHT = 22
const SPINE_GAP = 1.5
/** The cut between the Old and the New Testament. */
const TESTAMENT_GAP = 6
/** A book begun keeps a visible sliver, even at one chapter of fifty. */
const SPINE_MIN_FILL = 2

/** The width the page gives Ma Bible: the screen, at most 600, less its margins. */
const CONTENT_MAX = 600
const CONTENT_PADDING = 20
/** The card of the summary is padded by 20. */
const SUMMARY_PADDING = 20

/** The Bible in one line: a bar per book, filled from the bottom to the share read. */
const spineMarks = (shares: BibleCounts['shares'], width: number, colors: MapColors) => {
  const marks: Mark[] = []
  const fills: Mark[] = []
  // Rounded at the foot with the bar; square at the top where the reading stops, unless it reaches
  // the bar's own rounded top.
  const fill = (x: number, bar: number, share: number, color: string) => {
    const height = Math.max(SPINE_MIN_FILL, share * SPINE_HEIGHT)
    const top = SPINE_HEIGHT - height
    fills.push({ x, y: top, width: bar, height, radius: Math.min(CELL_RADIUS, height / 2), color })
    if (top > CELL_RADIUS) {
      const cap = Math.min(height / 2, CELL_RADIUS)
      fills.push({ x, y: top, width: bar, height: cap, radius: 0, color })
    }
  }
  const inner = width - TESTAMENT_GAP
  let left = 0
  for (const testament of TESTAMENTS) {
    const list = shares[testament]
    const span = (inner * list.length) / BIBLE.length
    const bar = (span - SPINE_GAP * (list.length - 1)) / list.length
    list.forEach(({ read, elsewhere }, index) => {
      const x = left + index * (bar + SPINE_GAP)
      marks.push({
        x,
        y: 0,
        width: bar,
        height: SPINE_HEIGHT,
        radius: CELL_RADIUS,
        color: colors.unread,
      })
      // What was read elsewhere stands on what was read here: drawn first, up to both.
      if (elsewhere > 0) fill(x, bar, read + elsewhere, colors.elsewhere)
      if (read > 0) fill(x, bar, read, colors.read)
    })
    left += span + TESTAMENT_GAP
  }
  return [...marks, ...fills]
}

/**
 * The head of « Chapitres lus »: the chapters read over the whole Bible, a bar per book filled to
 * the share read, the Testaments apart, and the books finished. The home of the journey shows it
 * as its tile.
 */
export const BibleSummary = ({
  map: { read: byTestament, shares, finished },
  width,
  colors,
  onMark,
}: {
  map: BibleCounts
  width: number
  colors: MapColors
  /** Opens « J'ai lu ailleurs ». */
  onMark?: () => void
}) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const spine = useMemo(() => spineMarks(shares, width, colors), [shares, width, colors])
  const read = byTestament.old + byTestament.new
  return (
    <>
      <HStack className="items-baseline justify-between gap-[8px]">
        <HStack className="items-baseline gap-[8px] flex-shrink">
          <Text className="text-[34px] font-bold" style={{ fontVariant: ['tabular-nums'] }}>
            {read}
          </Text>
          <Text className="text-[16px] text-grey">
            {t('journey.bible.chaptersRead', { count: read })}
          </Text>
        </HStack>
        <Text
          className="text-[20px] font-bold"
          style={{ color: theme.colors.primary, fontVariant: ['tabular-nums'] }}
        >
          {read > 0 && read < TOTAL / 100
            ? t('journey.bible.underOnePercent')
            : t('journey.bible.percent', { percent: Math.floor((read / TOTAL) * 100) })}
        </Text>
      </HStack>
      {/* The Bible in one line: a bar per book, filled to the share read, the Testaments apart. */}
      <Box
        className="mt-[12px]"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <MarkShapes width={width} height={SPINE_HEIGHT} marks={spine} />
      </Box>
      <HStack className="mt-[6px] justify-between gap-[8px]">
        {TESTAMENTS.map(testament => {
          return (
            <Text
              key={testament}
              className="text-[12px] text-grey"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {t(testament === 'new' ? 'journey.bible.newShort' : 'journey.bible.oldShort', {
                read: byTestament[testament],
                total: TESTAMENT_TOTALS[testament],
              })}
            </Text>
          )
        })}
      </HStack>
      <HStack className="mt-[10px] items-center justify-between gap-[12px]">
        <Text className="flex-shrink text-[13px] text-grey">
          {t('journey.bible.finishedBooksOf', { count: finished, total: BIBLE.length })}
        </Text>
        {onMark && (
          <Button small reverse onPress={onMark}>
            {t('journey.elsewhere.title')}
          </Button>
        )}
      </HStack>
    </>
  )
}

/**
 * « Lecture »: how much of the Bible is read, the way to « J'ai lu ailleurs », and the map of the
 * chapters, each opening in the Bible.
 */
const BibleMapTab = ({
  journey,
  onOpenChapter,
  onMark,
}: {
  journey: Journey
  onOpenChapter: (book: number, chapter: number) => void
  onMark?: () => void
}) => {
  const { t } = useTranslation()
  const window = useWindowDimensions()
  const [measured, setMeasured] = useState<number>()
  const { chapters } = journey
  const contentWidth = measured ?? Math.min(window.width, CONTENT_MAX) - 2 * CONTENT_PADDING
  const colors = useBibleMapColors()
  const map = useMemo(() => countBible(chapters), [chapters])

  return (
    <VStack
      className="gap-[20px]"
      onLayout={event => {
        const width = Math.round(event.nativeEvent.layout.width)
        if (width !== measured) setMeasured(width)
      }}
    >
      <Card className="p-[20px] gap-[16px]">
        <Box>
          <BibleSummary
            map={map}
            width={contentWidth - 2 * SUMMARY_PADDING}
            colors={colors}
            onMark={onMark}
          />
        </Box>
        <JourneyLegend
          items={[
            { label: t('journey.legend.read'), color: colors.read },
            { label: t('journey.legend.elsewhere'), color: colors.elsewhere },
            { label: t('journey.legend.unread'), color: colors.unread },
          ]}
        />
      </Card>
      <BibleMap chapters={chapters} map={map} width={contentWidth} onPressChapter={onOpenChapter} />
    </VStack>
  )
}

export default BibleMapTab
