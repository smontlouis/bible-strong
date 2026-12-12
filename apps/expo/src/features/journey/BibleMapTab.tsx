import { Fragment, memo, useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, useWindowDimensions } from 'react-native'

import books, { type Book } from '~assets/bible_versions/books-desc'
import Box, { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import { ListSeparator } from '~common/ui/ListSection'
import { radii } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import { chapterKey, type ChapterRecord } from './activity'
import { formatJourneyAgo } from './journeyFormat'
import type { Journey } from './journey'
import { bookAbbreviation } from './bookAbbreviations'
import { type Mark, MarkShapes } from './MarkShapes'
import { BIBLE_CHAPTERS } from './steps'

const BIBLE = (books as readonly Book[]).filter(book => book.Numero <= 66)
const TOTAL = BIBLE_CHAPTERS
const CELL = 11
const CELL_GAP = 2
/** Space between an opened book's separators and the stuck books around it. */
const OPEN_SPACING = 8
/** The column of the book's short name, wide enough for « 1Chr » or « Titus ». */
const LABEL_WIDTH = 38
/** The name's line: one line of squares and the gap under it, so names of stuck books never touch. */
const LABEL_LINE = CELL + CELL_GAP
/** A chapter square is a mark, drawn at half the radius of a mark. */
const CELL_RADIUS = radii.mark / 2
/** A chapter of an opened book: the same square, drawn larger, with the same rounding. */
const TILE = 26
const TILE_RADIUS = (TILE * CELL_RADIUS) / CELL
const TILE_GAP = 4
const TILE_SLOP = TILE_GAP / 2
/** The line of the summary: one bar per book, as tall as a name line and a half. */
const SPINE_HEIGHT = 22
const SPINE_GAP = 1.5
/** The cut between the Old and the New Testament. */
const TESTAMENT_GAP = 6
/** A book begun keeps a visible sliver, even at one chapter of fifty. */
const SPINE_MIN_FILL = 2

type Testament = 'old' | 'new'

const TESTAMENTS: Testament[] = ['old', 'new']

const testamentOf = (book: Book): Testament => (book.Numero >= 40 ? 'new' : 'old')
const TESTAMENT_BOOKS: Record<Testament, Book[]> = {
  old: BIBLE.filter(book => testamentOf(book) === 'old'),
  new: BIBLE.filter(book => testamentOf(book) === 'new'),
}
const TESTAMENT_TOTALS: Record<Testament, number> = {
  old: TESTAMENT_BOOKS.old.reduce((sum, book) => sum + book.Chapitres, 0),
  new: TESTAMENT_BOOKS.new.reduce((sum, book) => sum + book.Chapitres, 0),
}
/** The width the page gives Ma Bible: the screen, at most 600, less its margins. */
const CONTENT_MAX = 600
const CONTENT_PADDING = 20
/** The card of the summary is padded by 20; a book's line by 14, then its name and a gap of 10. */
const SUMMARY_PADDING = 20
const ROW_PADDING = 14
const ROW_GAP = 10

/** The squares of a closed book: as many to a line as fit, the lines CELL_GAP apart. */
const squareMarks = (records: (ChapterRecord | undefined)[], width: number, colors: Colors) => {
  const perLine = Math.max(1, Math.floor((width + CELL_GAP) / (CELL + CELL_GAP)))
  const lines = Math.ceil(records.length / perLine)
  const marks: Mark[] = records.map((record, index) => ({
    x: (index % perLine) * (CELL + CELL_GAP),
    y: Math.floor(index / perLine) * (CELL + CELL_GAP),
    width: CELL,
    height: CELL,
    radius: CELL_RADIUS,
    color: record ? colors.read : colors.unread,
  }))
  return { marks, height: lines * CELL + (lines - 1) * CELL_GAP }
}

/** The Bible in one line: a bar per book, filled from the bottom to the share read. */
const spineMarks = (shares: Record<Testament, number[]>, width: number, colors: Colors) => {
  const marks: Mark[] = []
  const fills: Mark[] = []
  const inner = width - TESTAMENT_GAP
  let left = 0
  for (const testament of TESTAMENTS) {
    const list = shares[testament]
    const span = (inner * list.length) / BIBLE.length
    const bar = (span - SPINE_GAP * (list.length - 1)) / list.length
    list.forEach((share, index) => {
      const x = left + index * (bar + SPINE_GAP)
      marks.push({
        x,
        y: 0,
        width: bar,
        height: SPINE_HEIGHT,
        radius: CELL_RADIUS,
        color: colors.unread,
      })
      if (share > 0) {
        const height = Math.max(SPINE_MIN_FILL, share * SPINE_HEIGHT)
        const top = SPINE_HEIGHT - height
        // Rounded at the foot with the bar; square at the top where the reading stops, unless it
        // reaches the bar's own rounded top.
        fills.push({
          x,
          y: top,
          width: bar,
          height,
          radius: Math.min(CELL_RADIUS, height / 2),
          color: colors.read,
        })
        if (top > CELL_RADIUS) {
          fills.push({
            x,
            y: top,
            width: bar,
            height: Math.min(height / 2, CELL_RADIUS),
            radius: 0,
            color: colors.read,
          })
        }
      }
    })
    left += span + TESTAMENT_GAP
  }
  return [...marks, ...fills]
}

type Colors = { read: string; unread: string; unreadNumber: string; reverse: string }

type BookView = {
  book: Book
  records: (ChapterRecord | undefined)[]
  readCount: number
}

/**
 * A book of Ma Bible: closed, its short name and its squares, drawn as one picture; open, its
 * chapters as buttons that open them. Memoised, so opening a book redraws that book alone.
 */
const BookRow = memo(
  ({
    view,
    open,
    first,
    last,
    gridWidth,
    colors,
    onToggle,
    onOpenChapter,
  }: {
    view: BookView
    open: boolean
    first: boolean
    last: boolean
    gridWidth: number
    colors: Colors
    onToggle: (book: number) => void
    onOpenChapter: (book: number, chapter: number) => void
  }) => {
    const { t, i18n } = useTranslation()
    const { book, records, readCount } = view
    const squares = useMemo(
      () => (open ? undefined : squareMarks(records, gridWidth, colors)),
      [open, records, gridWidth, colors]
    )
    return (
      <Box>
        {open && !first && (
          // Air between the stuck books above and the opened one.
          <Box style={{ marginTop: OPEN_SPACING }}>
            <ListSeparator />
          </Box>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={t('journey.bible.bookLabel', {
            book: t(book.Nom),
            count: readCount,
            total: book.Chapitres,
          })}
          onPress={() => onToggle(book.Numero)}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          {open ? (
            <HStack className="items-center justify-between gap-[8px] px-[14px] pt-[8px] pb-[6px]">
              <Text className="text-[14px] font-semibold">{t(book.Nom)}</Text>
              <HStack className="items-center gap-[4px]">
                <Text className="text-[12px] text-grey" style={{ fontVariant: ['tabular-nums'] }}>
                  {readCount} / {book.Chapitres}
                </Text>
                <FeatherIcon name="chevron-up" size={14} color="grey" />
              </HStack>
            </HStack>
          ) : (
            // The book on the left of its line, its chapters wrapping beside it.
            // No padding: a book's line is as tall as its squares and the books sit
            // CELL_GAP apart, like the lines of squares inside a book.
            <HStack
              className="items-start gap-[10px] px-[14px]"
              style={{ paddingBottom: CELL_GAP }}
            >
              {/* The name sits on the first line of squares, as tall as one line plus its gap. */}
              <Box style={{ width: LABEL_WIDTH, height: CELL }}>
                <Text
                  className={`text-[12px] font-semibold ${readCount === book.Chapitres ? 'text-default' : 'text-grey'}`}
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: -(LABEL_LINE - CELL) / 2,
                    lineHeight: LABEL_LINE,
                  }}
                  numberOfLines={1}
                >
                  {bookAbbreviation(book.Numero, i18n.language)}
                </Text>
              </Box>
              {squares && (
                <MarkShapes width={gridWidth} height={squares.height} marks={squares.marks} />
              )}
            </HStack>
          )}
        </Pressable>
        {open && (
          <VStack className="px-[14px] pb-[10px] gap-[10px]">
            <HStack className="flex-wrap" style={{ gap: TILE_GAP }}>
              {records.map((record, index) => (
                <Pressable
                  key={index}
                  accessibilityRole="button"
                  accessibilityLabel={
                    record
                      ? t('journey.bible.chapterRead', {
                          chapter: index + 1,
                          ago: formatJourneyAgo(record.last, i18n.language, t),
                        })
                      : t('journey.bible.chapterUnread', { chapter: index + 1 })
                  }
                  onPress={() => onOpenChapter(book.Numero, index + 1)}
                  // Half the gap on each side: every point of the grid lands on a chapter.
                  hitSlop={TILE_SLOP}
                  style={({ pressed }) => ({
                    width: TILE,
                    height: TILE,
                    borderRadius: TILE_RADIUS,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: record ? colors.read : colors.unread,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text
                    className="text-[11px] font-semibold"
                    style={{
                      color: record ? colors.reverse : colors.unreadNumber,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {index + 1}
                  </Text>
                </Pressable>
              ))}
            </HStack>
          </VStack>
        )}
        {open && !last && (
          <Box style={{ marginBottom: OPEN_SPACING }}>
            <ListSeparator />
          </Box>
        )}
      </Box>
    )
  }
)

/**
 * « Ma Bible »: the chapters of the Bible (1 190 in the app's numbering), each a small square that colours in once read and deepens when
 * read again. A book opens its chapters with the dates of the first and last reading; a chapter
 * opens in a tab. Nothing of this shows in the text while reading.
 *
 * The squares of the closed books and the bars of the summary are drawn as pictures (MarkShapes),
 * not as a view each: some 1 400 marks would otherwise be as many native views.
 */
const BibleMapTab = ({
  journey,
  onOpenChapter,
}: {
  journey: Journey
  onOpenChapter: (book: number, chapter: number) => void
}) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const window = useWindowDimensions()
  const [openBook, setOpenBook] = useState<number>()
  const [measured, setMeasured] = useState<number>()
  const { chapters } = journey
  const contentWidth = measured ?? Math.min(window.width, CONTENT_MAX) - 2 * CONTENT_PADDING
  const gridWidth = contentWidth - 2 * ROW_PADDING - LABEL_WIDTH - ROW_GAP
  const spineWidth = contentWidth - 2 * SUMMARY_PADDING

  const colors = useMemo<Colors>(
    () => ({
      read: theme.colors.primary,
      unread: colorWithOpacity(theme.colors.default, 0.08) ?? theme.colors.border,
      // The number of a chapter not read yet is washed out, so the read ones stand out.
      unreadNumber: colorWithOpacity(theme.colors.default, 0.4) ?? theme.colors.grey,
      reverse: theme.colors.reverse,
    }),
    [theme]
  )

  // One pass over the chapters: each book's records and what is read, by Testament.
  const map = useMemo(() => {
    const views = {} as Record<Testament, BookView[]>
    const read = { old: 0, new: 0 } as Record<Testament, number>
    const shares = { old: [], new: [] } as Record<Testament, number[]>
    let finished = 0
    for (const testament of TESTAMENTS) {
      views[testament] = TESTAMENT_BOOKS[testament].map(book => {
        const records = Array.from(
          { length: book.Chapitres },
          (_, index) => chapters[chapterKey(book.Numero, index + 1)]
        )
        const readCount = records.filter(Boolean).length
        read[testament] += readCount
        shares[testament].push(readCount / book.Chapitres)
        if (readCount === book.Chapitres) finished += 1
        return { book, records, readCount }
      })
    }
    return { views, read, shares, finished, total: read.old + read.new }
  }, [chapters])

  const spine = useMemo(
    () => spineMarks(map.shares, spineWidth, colors),
    [map.shares, spineWidth, colors]
  )
  const onToggle = useCallback(
    (book: number) => setOpenBook(current => (current === book ? undefined : book)),
    []
  )
  const read = map.total

  return (
    <VStack
      className="gap-[20px]"
      onLayout={event => {
        const width = Math.round(event.nativeEvent.layout.width)
        if (width !== measured) setMeasured(width)
      }}
    >
      <Card className="p-[20px]">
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
          <MarkShapes width={spineWidth} height={SPINE_HEIGHT} marks={spine} />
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
                  read: map.read[testament],
                  total: TESTAMENT_TOTALS[testament],
                })}
              </Text>
            )
          })}
        </HStack>
        <Text className="mt-[10px] text-[13px] text-grey">
          {t('journey.bible.finishedBooksOf', { count: map.finished, total: BIBLE.length })}
        </Text>
      </Card>

      <VStack className="gap-[12px]">
        {TESTAMENTS.map(testament => {
          const views = map.views[testament]
          return (
            <Fragment key={testament}>
              <HStack className="justify-between items-baseline px-[4px]">
                <Text className="text-[13px] text-grey">
                  {testament === 'new' ? t('journey.bible.newTitle') : t('journey.bible.oldTitle')}
                </Text>
                <Text className="text-[13px] text-grey" style={{ fontVariant: ['tabular-nums'] }}>
                  {map.read[testament]} / {TESTAMENT_TOTALS[testament]}
                </Text>
              </HStack>
              <Card className="py-[12px]">
                {views.map((view, index) => (
                  <BookRow
                    key={view.book.Numero}
                    view={view}
                    open={openBook === view.book.Numero}
                    first={index === 0}
                    last={index === views.length - 1}
                    gridWidth={gridWidth}
                    colors={colors}
                    onToggle={onToggle}
                    onOpenChapter={onOpenChapter}
                  />
                ))}
              </Card>
            </Fragment>
          )
        })}
      </VStack>
    </VStack>
  )
}

export default BibleMapTab
