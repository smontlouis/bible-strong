import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PixelRatio, useWindowDimensions } from 'react-native'

import books, { type Book } from '~assets/bible_versions/books-desc'
import Box, { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import { chapterKey } from './activity'
import { formatJourneyAgo } from './journeyFormat'
import type { Journey } from './journey'
import { bookAbbreviation } from './bookAbbreviations'
import BibleMapGrid from './BibleMapGrid'
import { CELL_RADIUS, type MapBookText, type MapColors } from './BibleMapParts'
import { layoutBibleMap, type MapSection } from './bibleMapLayout'
import { type Mark, MarkShapes } from './MarkShapes'
import { BIBLE_CHAPTERS } from './steps'

const BIBLE = (books as readonly Book[]).filter(book => book.Numero <= 66)
const TOTAL = BIBLE_CHAPTERS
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
/** The card of the summary is padded by 20. */
const SUMMARY_PADDING = 20

/** The Bible in one line: a bar per book, filled from the bottom to the share read. */
const spineMarks = (shares: Record<Testament, number[]>, width: number, colors: MapColors) => {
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

/**
 * The head of « Chapitres lus »: the chapters read over the whole Bible, a bar per book filled to
 * the share read, the Testaments apart, and the books finished. The home of the journey shows it
 * as its tile.
 */
export const BibleSummary = ({
  read: byTestament,
  shares,
  finished,
  width,
  colors,
}: {
  read: Record<Testament, number>
  shares: Record<Testament, number[]>
  finished: number
  width: number
  colors: MapColors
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
      <Text className="mt-[10px] text-[13px] text-grey">
        {t('journey.bible.finishedBooksOf', { count: finished, total: BIBLE.length })}
      </Text>
    </>
  )
}

/** The colours of the map and of its summary, from the theme. */
export const useBibleMapColors = () => {
  const theme = useTheme()
  return useMemo<MapColors>(
    () => ({
      read: theme.colors.primary,
      unread: colorWithOpacity(theme.colors.default, 0.08) ?? theme.colors.border,
      // The number of a chapter not read yet is washed out, so the read ones stand out.
      unreadNumber: colorWithOpacity(theme.colors.default, 0.4) ?? theme.colors.grey,
      reverse: theme.colors.reverse,
      text: theme.colors.default,
      grey: theme.colors.grey,
      separator: theme.colors.separator,
      surface: theme.colors.surface,
    }),
    [theme]
  )
}

/** What the journal says of each book and each Testament: the chapters read and the books done. */
export const bibleProgress = (chapters: Journey['chapters']) => {
  const read = { old: 0, new: 0 } as Record<Testament, number>
  const shares = { old: [], new: [] } as Record<Testament, number[]>
  let finished = 0
  for (const testament of TESTAMENTS) {
    for (const book of TESTAMENT_BOOKS[testament]) {
      let count = 0
      for (let chapter = 1; chapter <= book.Chapitres; chapter++)
        if (chapters[chapterKey(book.Numero, chapter)]) count += 1
      read[testament] += count
      shares[testament].push(count / book.Chapitres)
      if (count === book.Chapitres) finished += 1
    }
  }
  return { read, shares, finished }
}

/**
 * « Ma Bible »: the chapters of the Bible (1 190 in the app's numbering), each a small square that
 * colours in once read. A book opens its chapters with the dates of the first and last reading; a
 * chapter opens in a tab. Nothing of this shows in the text while reading.
 *
 * The two Testaments are one picture on a phone (BibleMapGrid): some 1 400 marks would otherwise be
 * as many native views, and a canvas per book 66 surfaces. The summary's bars are a picture too.
 */
const BibleMapTab = ({
  journey,
  onOpenChapter,
}: {
  journey: Journey
  onOpenChapter: (book: number, chapter: number) => void
}) => {
  const { t, i18n } = useTranslation()
  const window = useWindowDimensions()
  const [openBook, setOpenBook] = useState<number>()
  const [measured, setMeasured] = useState<number>()
  const { chapters } = journey
  const contentWidth = measured ?? Math.min(window.width, CONTENT_MAX) - 2 * CONTENT_PADDING
  const spineWidth = contentWidth - 2 * SUMMARY_PADDING

  const colors = useBibleMapColors()

  // One pass over the chapters: each book's chapters read, and what is read by Testament.
  const map = useMemo(() => {
    const sections: MapSection<Testament>[] = []
    const read = { old: 0, new: 0 } as Record<Testament, number>
    const shares = { old: [], new: [] } as Record<Testament, number[]>
    const counts: Record<number, number> = {}
    let finished = 0
    for (const testament of TESTAMENTS) {
      sections.push({
        key: testament,
        books: TESTAMENT_BOOKS[testament].map(book => {
          const chapterRead = Array.from(
            { length: book.Chapitres },
            (_, index) => !!chapters[chapterKey(book.Numero, index + 1)]
          )
          const readCount = chapterRead.filter(Boolean).length
          counts[book.Numero] = readCount
          read[testament] += readCount
          shares[testament].push(readCount / book.Chapitres)
          if (readCount === book.Chapitres) finished += 1
          return { id: book.Numero, read: chapterRead }
        }),
      })
    }
    return { sections, counts, read, shares, finished, total: read.old + read.new }
  }, [chapters])

  const layout = useMemo(
    () =>
      layoutBibleMap({
        sections: map.sections,
        width: contentWidth,
        openBook,
        hairline: 1 / PixelRatio.get(),
      }),
    [map.sections, contentWidth, openBook]
  )

  const bookTexts = useMemo(() => {
    const texts: Record<number, MapBookText> = {}
    for (const book of BIBLE) {
      const count = map.counts[book.Numero] ?? 0
      texts[book.Numero] = {
        abbreviation: bookAbbreviation(book.Numero, i18n.language),
        name: t(book.Nom),
        count: `${count} / ${book.Chapitres}`,
        finished: count === book.Chapitres,
        label: t('journey.bible.bookLabel', { book: t(book.Nom), count, total: book.Chapitres }),
      }
    }
    return texts
  }, [map.counts, t, i18n.language])

  const titles = {
    old: { title: t('journey.bible.oldTitle'), count: `${map.read.old} / ${TESTAMENT_TOTALS.old}` },
    new: { title: t('journey.bible.newTitle'), count: `${map.read.new} / ${TESTAMENT_TOTALS.new}` },
  }

  const chapterLabel = (book: number, chapter: number) => {
    const record = chapters[chapterKey(book, chapter)]
    return record
      ? t('journey.bible.chapterRead', {
          chapter,
          ago: formatJourneyAgo(record.last, i18n.language, t),
        })
      : t('journey.bible.chapterUnread', { chapter })
  }

  return (
    <VStack
      className="gap-[20px]"
      onLayout={event => {
        const width = Math.round(event.nativeEvent.layout.width)
        if (width !== measured) setMeasured(width)
      }}
    >
      <Card className="p-[20px]">
        <BibleSummary
          read={map.read}
          shares={map.shares}
          finished={map.finished}
          width={spineWidth}
          colors={colors}
        />
      </Card>

      <BibleMapGrid
        layout={layout}
        titles={titles}
        books={bookTexts}
        chapterLabel={chapterLabel}
        colors={colors}
        onToggle={book => setOpenBook(current => (current === book ? undefined : book))}
        onOpenChapter={onOpenChapter}
      />
    </VStack>
  )
}

export default BibleMapTab
