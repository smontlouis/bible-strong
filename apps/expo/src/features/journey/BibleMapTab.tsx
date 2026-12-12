import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'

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
const TILE = 36
const TILE_RADIUS = (TILE * CELL_RADIUS) / CELL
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
const testamentBooks = (testament: Testament) =>
  BIBLE.filter(book => testamentOf(book) === testament)

/**
 * « Ma Bible »: the chapters of the Bible (1 190 in the app's numbering), each a small square that colours in once read and deepens when
 * read again. A book opens its chapters with the dates of the first and last reading; a chapter
 * opens in a tab. Nothing of this shows in the text while reading.
 */
const BibleMapTab = ({
  journey,
  onOpenChapter,
}: {
  journey: Journey
  onOpenChapter: (book: number, chapter: number) => void
}) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const [openBook, setOpenBook] = useState<number>()
  const { chapters } = journey

  const recordsOf = (book: Book) =>
    Array.from(
      { length: book.Chapitres },
      (_, index) => chapters[chapterKey(book.Numero, index + 1)]
    )
  const readIn = (list: Book[]) =>
    list.reduce((sum, book) => sum + recordsOf(book).filter(Boolean).length, 0)
  const read = readIn(BIBLE)
  const finishedBooks = BIBLE.filter(book => recordsOf(book).every(Boolean)).length

  const unread = colorWithOpacity(theme.colors.default, 0.08) ?? theme.colors.border
  const cellColor = (record?: ChapterRecord) => (record ? theme.colors.primary : unread)
  // The number of a chapter not read yet is washed out, so the read ones stand out.
  const unreadNumber = colorWithOpacity(theme.colors.default, 0.4) ?? theme.colors.grey

  return (
    <VStack className="gap-[20px]">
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
        <HStack
          className="mt-[12px]"
          style={{ height: SPINE_HEIGHT, gap: TESTAMENT_GAP }}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {TESTAMENTS.map(testament => (
            <HStack
              key={testament}
              style={{ flex: testamentBooks(testament).length, gap: SPINE_GAP }}
            >
              {testamentBooks(testament).map(book => {
                const share = recordsOf(book).filter(Boolean).length / book.Chapitres
                return (
                  <Box
                    key={book.Numero}
                    className="flex-1 overflow-hidden justify-end"
                    style={{ backgroundColor: unread, borderRadius: CELL_RADIUS }}
                  >
                    {share > 0 && (
                      <Box
                        style={{
                          height: Math.max(SPINE_MIN_FILL, share * SPINE_HEIGHT),
                          backgroundColor: theme.colors.primary,
                        }}
                      />
                    )}
                  </Box>
                )
              })}
            </HStack>
          ))}
        </HStack>
        <HStack className="mt-[6px] justify-between gap-[8px]">
          {TESTAMENTS.map(testament => {
            const shown = testamentBooks(testament)
            return (
              <Text
                key={testament}
                className="text-[12px] text-grey"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {t(testament === 'new' ? 'journey.bible.newShort' : 'journey.bible.oldShort', {
                  read: readIn(shown),
                  total: shown.reduce((sum, book) => sum + book.Chapitres, 0),
                })}
              </Text>
            )
          })}
        </HStack>
        <Text className="mt-[10px] text-[13px] text-grey">
          {t('journey.bible.finishedBooksOf', { count: finishedBooks, total: BIBLE.length })}
        </Text>
      </Card>

      <VStack className="gap-[12px]">
        {TESTAMENTS.map(testament => {
          const shown = testamentBooks(testament)
          const shownTotal = shown.reduce((sum, book) => sum + book.Chapitres, 0)
          const shownRead = readIn(shown)
          return (
            <Fragment key={testament}>
              <HStack className="justify-between items-baseline px-[4px]">
                <Text className="text-[13px] text-grey">
                  {testament === 'new' ? t('journey.bible.newTitle') : t('journey.bible.oldTitle')}
                </Text>
                <Text className="text-[13px] text-grey" style={{ fontVariant: ['tabular-nums'] }}>
                  {shownRead} / {shownTotal}
                </Text>
              </HStack>
              <Card className="py-[12px]">
                {shown.map((book, index) => {
                  const records = recordsOf(book)
                  const readCount = records.filter(Boolean).length
                  const open = openBook === book.Numero
                  return (
                    <Box key={book.Numero}>
                      {open && index > 0 && (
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
                        onPress={() => setOpenBook(open ? undefined : book.Numero)}
                        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                      >
                        {open ? (
                          <HStack className="items-center justify-between gap-[8px] px-[14px] pt-[12px] pb-[8px]">
                            <Text className="text-[14px] font-semibold">{t(book.Nom)}</Text>
                            <HStack className="items-center gap-[4px]">
                              <Text
                                className="text-[12px] text-grey"
                                style={{ fontVariant: ['tabular-nums'] }}
                              >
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
                            <HStack className="flex-1 flex-wrap" style={{ gap: CELL_GAP }}>
                              {records.map((record, chapter) => (
                                <Box
                                  key={chapter}
                                  style={{
                                    width: CELL,
                                    height: CELL,
                                    borderRadius: CELL_RADIUS,
                                    backgroundColor: cellColor(record),
                                  }}
                                />
                              ))}
                            </HStack>
                          </HStack>
                        )}
                      </Pressable>
                      {open && (
                        <VStack className="px-[14px] pb-[14px] gap-[10px]">
                          <HStack className="flex-wrap gap-[6px]">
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
                                style={({ pressed }) => ({
                                  width: TILE,
                                  height: TILE,
                                  borderRadius: TILE_RADIUS,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  backgroundColor: cellColor(record),
                                  opacity: pressed ? 0.7 : 1,
                                })}
                              >
                                <Text
                                  className="text-[13px] font-semibold"
                                  style={{
                                    color: record ? theme.colors.reverse : unreadNumber,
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
                      {open && index < shown.length - 1 && (
                        <Box style={{ marginBottom: OPEN_SPACING }}>
                          <ListSeparator />
                        </Box>
                      )}
                    </Box>
                  )
                })}
              </Card>
            </Fragment>
          )
        })}
      </VStack>
    </VStack>
  )
}

export default BibleMapTab
