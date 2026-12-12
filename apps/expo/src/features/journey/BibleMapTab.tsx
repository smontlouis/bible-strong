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
import { formatJourneyDate } from './journeyFormat'
import type { Journey } from './journey'
import { bookAbbreviation } from './bookAbbreviations'
import { BIBLE_CHAPTERS } from './steps'

const BIBLE = (books as readonly Book[]).filter(book => book.Numero <= 66)
const TOTAL = BIBLE_CHAPTERS
const CELL = 9
const CELL_GAP = 2
/** The column of the book's short name, wide enough for « 1Chr » or « Titus ». */
const LABEL_WIDTH = 38
/** The name's line: one line of squares and the gap under it, so names of stuck books never touch. */
const LABEL_LINE = CELL + CELL_GAP
/** A chapter square is a mark, drawn at half the radius of a mark for its 9 points. */
const CELL_RADIUS = radii.mark / 2

type Testament = 'old' | 'new'

const TESTAMENTS: Testament[] = ['old', 'new']

const testamentOf = (book: Book): Testament => (book.Numero >= 40 ? 'new' : 'old')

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

  return (
    <VStack className="gap-[20px]">
      <Card className="p-[20px] gap-[10px]">
        <HStack className="items-baseline gap-[8px]">
          <Text className="text-[34px] font-bold" style={{ fontVariant: ['tabular-nums'] }}>
            {read}
          </Text>
          <Text className="text-[16px] text-grey">
            {t('journey.bible.chaptersOf', { total: TOTAL.toLocaleString(i18n.language) })}
          </Text>
        </HStack>
        <Box className="h-[6px] rounded-full overflow-hidden bg-opacity5">
          <Box
            className="h-[6px] rounded-full bg-primary"
            style={{ width: `${(read / TOTAL) * 100}%` }}
          />
        </Box>
        <HStack className="gap-[16px] flex-wrap">
          <Text className="text-[14px] text-grey">
            {t('journey.bible.finishedBooks', { count: finishedBooks })}
          </Text>
          <Text className="text-[14px] text-grey">
            {t('journey.bible.wholeBible', { percent: Math.floor((read / TOTAL) * 100) })}
          </Text>
        </HStack>
      </Card>

      <VStack className="gap-[12px]">
        {TESTAMENTS.map(testament => {
          const shown = BIBLE.filter(book => testamentOf(book) === testament)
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
                      {open && index > 0 && <ListSeparator />}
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
                                className={`text-[10px] font-semibold ${readCount === book.Chapitres ? 'text-default' : 'text-grey'}`}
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
                                        date: formatJourneyDate(record.last, i18n.language),
                                      })
                                    : t('journey.bible.chapterUnread', { chapter: index + 1 })
                                }
                                onPress={() => onOpenChapter(book.Numero, index + 1)}
                                style={({ pressed }) => ({
                                  width: 36,
                                  height: 36,
                                  borderRadius: radii.tile,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  backgroundColor: cellColor(record),
                                  opacity: pressed ? 0.7 : 1,
                                })}
                              >
                                <Text
                                  className="text-[13px] font-semibold"
                                  style={{
                                    color: record ? theme.colors.reverse : theme.colors.default,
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
                      {open && index < shown.length - 1 && <ListSeparator />}
                    </Box>
                  )
                })}
              </Card>
            </Fragment>
          )
        })}
        <HStack className="gap-[14px] px-[4px] items-center">
          {[
            { color: unread, label: t('journey.bible.legendUnread') },
            { color: theme.colors.primary, label: t('journey.bible.legendRead') },
          ].map(item => (
            <HStack key={item.label} className="items-center gap-[6px]">
              <Box
                style={{
                  width: CELL,
                  height: CELL,
                  borderRadius: CELL_RADIUS,
                  backgroundColor: item.color,
                }}
              />
              <Text className="text-[12px] text-grey">{item.label}</Text>
            </HStack>
          ))}
        </HStack>
        <Text className="text-[13px] leading-[18px] text-grey px-[4px]">
          {t('journey.bible.hint')}
        </Text>
      </VStack>
    </VStack>
  )
}

export default BibleMapTab
