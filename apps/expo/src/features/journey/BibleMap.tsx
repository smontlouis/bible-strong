import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PixelRatio } from 'react-native'

import books, { type Book } from '~assets/bible_versions/books-desc'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import { chapterKey, type ChapterRecord } from './activity'
import BibleMapGrid from './BibleMapGrid'
import type { BookAction, MapBookText, MapColors } from './BibleMapParts'
import { layoutBibleMap, type MapSection } from './bibleMapLayout'
import { bookAbbreviation } from './bookAbbreviations'
import { elsewhereColor } from './journeyColors'
import { formatJourneyAgo } from './journeyFormat'

export const BIBLE = (books as readonly Book[]).filter(book => book.Numero <= 66)
export type Testament = 'old' | 'new'

export const TESTAMENTS: Testament[] = ['old', 'new']

const testamentOf = (book: Book): Testament => (book.Numero >= 40 ? 'new' : 'old')
const TESTAMENT_BOOKS: Record<Testament, Book[]> = {
  old: BIBLE.filter(book => testamentOf(book) === 'old'),
  new: BIBLE.filter(book => testamentOf(book) === 'new'),
}
export const TESTAMENT_TOTALS: Record<Testament, number> = {
  old: TESTAMENT_BOOKS.old.reduce((sum, book) => sum + book.Chapitres, 0),
  new: TESTAMENT_BOOKS.new.reduce((sum, book) => sum + book.Chapitres, 0),
}
/** What the map and its summary count of the chapters read, in one pass. */
export type BibleCounts = {
  /** Each Testament's books, each chapter's reading in order. */
  sections: MapSection<Testament>[]
  /** Chapters read of each book, and of each Testament, here and elsewhere. */
  counts: Record<number, number>
  read: Record<Testament, number>
  /** Of each book, the share read in the app and the share read only elsewhere. */
  shares: Record<Testament, { read: number; elsewhere: number }[]>
  /** Chapters read only outside the app. */
  elsewhere: number
  finished: number
}

export const countBible = (
  chapters: Record<string, ChapterRecord>,
  ringed?: ReadonlySet<string>
): BibleCounts => {
  const result: BibleCounts = {
    sections: [],
    counts: {},
    read: { old: 0, new: 0 },
    shares: { old: [], new: [] },
    elsewhere: 0,
    finished: 0,
  }
  for (const testament of TESTAMENTS) {
    result.sections.push({
      key: testament,
      books: TESTAMENT_BOOKS[testament].map(book => {
        const keys = Array.from({ length: book.Chapitres }, (_, index) =>
          chapterKey(book.Numero, index + 1)
        )
        const read = keys.map(key => !!chapters[key] && !chapters[key].elsewhere)
        const elsewhere = keys.map(key => !!chapters[key]?.elsewhere)
        const here = read.filter(Boolean).length
        const away = elsewhere.filter(Boolean).length
        result.counts[book.Numero] = here + away
        result.read[testament] += here + away
        result.elsewhere += away
        result.shares[testament].push({
          read: here / book.Chapitres,
          elsewhere: away / book.Chapitres,
        })
        if (here + away === book.Chapitres) result.finished += 1
        return {
          id: book.Numero,
          read,
          elsewhere,
          ...(ringed && { ringed: keys.map(key => ringed.has(key)) }),
        }
      }),
    })
  }
  return result
}

/** The colours of the map and of its summary, from the theme. */
export const useBibleMapColors = () => {
  const theme = useTheme()
  return useMemo<MapColors>(
    () => ({
      read: theme.colors.primary,
      elsewhere: elsewhereColor(theme),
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

/**
 * The chapters of the Bible (1 190 in the app's numbering), each a small square that colours in once
 * read, paler when it was only read outside the app. A book opens its chapters; what a chapter does
 * is the page's: opened from « Lecture », marked in « J'ai lu ailleurs ».
 *
 * The two Testaments are one picture on a phone (BibleMapGrid): some 1 400 marks would otherwise be
 * as many native views, and a canvas per book 66 surfaces.
 */
const BibleMap = ({
  chapters,
  map,
  width,
  onPressChapter,
  bookAction,
}: {
  chapters: Record<string, ChapterRecord>
  map: BibleCounts
  width: number
  onPressChapter: (book: number, chapter: number) => void
  bookAction?: (book: number) => BookAction | undefined
}) => {
  const { t, i18n } = useTranslation()
  const [openBook, setOpenBook] = useState<number>()
  const colors = useBibleMapColors()

  const layout = useMemo(
    () =>
      layoutBibleMap({
        sections: map.sections,
        width,
        openBook,
        hairline: 1 / PixelRatio.get(),
      }),
    [map.sections, width, openBook]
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
    if (!record) return t('journey.bible.chapterUnread', { chapter })
    if (record.elsewhere) return t('journey.bible.chapterElsewhere', { chapter })
    return t('journey.bible.chapterRead', {
      chapter,
      ago: record.last ? formatJourneyAgo(record.last, i18n.language, t) : '',
    })
  }

  return (
    <BibleMapGrid
      layout={layout}
      titles={titles}
      books={bookTexts}
      chapterLabel={chapterLabel}
      colors={colors}
      onToggle={book => setOpenBook(current => (current === book ? undefined : book))}
      onOpenChapter={onPressChapter}
      bookAction={openBook === undefined ? undefined : bookAction?.(openBook)}
    />
  )
}

export default BibleMap
