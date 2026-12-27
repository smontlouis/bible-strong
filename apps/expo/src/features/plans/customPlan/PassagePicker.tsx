import { useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Sheet from '~common/ModalSheet'
import { SheetFooter, SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Box, { TouchableBox } from '~common/ui/Box'
import Button from '~common/ui/Button'
import { twMerge } from '~common/ui/classNames'
import Text from '~common/ui/Text'
import { getBook } from '~helpers/bibleBookCatalog'
import { BIBLE_PARTS, getBiblePart, getBiblePartColors } from '~themes/bibleBookColors'
import { useTheme } from '~themes/ThemeProvider'
import { ChipRow } from './CreatePlanControls'
import type { WordTable } from './generator'
import { passageLabel } from './passageLabel'
import {
  bookRange,
  chapterRange,
  chaptersIn,
  isWholeChapters,
  versesIn,
  type PassageRange,
} from './passages'

/** Two ends of a selection, tapped one after the other; the second is missing at first. */
type Ends = { first?: number; last?: number }

type Selection = {
  book?: number
  chapters: Ends
  /** The verses of the one chapter chosen are on screen, instead of the chapters. */
  inVerses: boolean
  verses: Ends
}

const EMPTY: Selection = { chapters: {}, inVerses: false, verses: {} }

const ordered = ({ first, last = first }: Ends) =>
  first === undefined || last === undefined
    ? undefined
    : { from: Math.min(first, last), to: Math.max(first, last) }

/** The first tap starts a selection, the second ends it, the next one starts afresh. */
const tapped = ({ first, last }: Ends, number: number): Ends =>
  first === undefined || last !== undefined
    ? { first: number }
    : first === number
      ? {}
      : { first, last: number }

const selectionOf = (words: WordTable, range: PassageRange): Selection => {
  const { book, startChapter, startVerse, endChapter, endVerse } = range
  const oneChapter = startChapter === endChapter
  const inVerses = oneChapter && !isWholeChapters(words, range)
  return {
    book,
    chapters: oneChapter ? { first: startChapter } : { first: startChapter, last: endChapter },
    inVerses,
    verses: inVerses ? { first: startVerse, last: endVerse } : {},
  }
}

const selectedRange = (words: WordTable, selection: Selection): PassageRange | undefined => {
  const { book } = selection
  const chapters = ordered(selection.chapters)
  if (!book || !chapters) return undefined
  const range = chapterRange(words, book, chapters.from, chapters.to)
  const verses = selection.inVerses ? ordered(selection.verses) : undefined
  return verses ? { ...range, startVerse: verses.from, endVerse: verses.to } : range
}

const CELL_SIZE = 48
const CELL_GAP = 8

const NumberGrid = ({
  count,
  ends,
  label,
  onPress,
}: {
  count: number
  ends: Ends
  label: string
  onPress: (number: number) => void
}) => {
  const span = ordered(ends)
  const [width, setWidth] = useState(0)
  // As many cells a row as fit, a little wider than 48 so that they fill it.
  const perRow = Math.max(1, Math.floor((width + CELL_GAP) / (CELL_SIZE + CELL_GAP)))
  const cell = width ? Math.floor((width - CELL_GAP * (perRow - 1)) / perRow) : CELL_SIZE
  return (
    <Box
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      className="flex-row flex-wrap"
      style={{ gap: CELL_GAP }}
    >
      {Array.from({ length: count }, (_, index) => index + 1).map(number => {
        const selected = !!span && number >= span.from && number <= span.to
        const isEnd = !!span && (number === span.from || number === span.to)
        return (
          <TouchableBox
            key={number}
            onPress={() => onPress(number)}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${number}`}
            accessibilityState={{ selected }}
            className={twMerge(
              'rounded-[8px] border-continuous items-center justify-center bg-opacity5',
              selected && 'bg-light-primary',
              isEnd && 'bg-primary'
            )}
            style={{ width: cell, height: CELL_SIZE }}
          >
            <Text
              className={twMerge(
                'text-default text-[16px]',
                selected && 'text-link font-bold',
                isEnd && 'text-white'
              )}
            >
              {number}
            </Text>
          </TouchableBox>
        )
      })}
    </Box>
  )
}

const ModeButton = ({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string
  selected: boolean
  disabled?: boolean
  onPress: () => void
}) => (
  <Link
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityState={{ selected, disabled: Boolean(disabled) }}
    className={twMerge(
      'flex-1 h-[44px] rounded-[12px] border-continuous items-center justify-center bg-opacity5 border-2 border-transparent',
      selected && 'border-primary',
      disabled && 'opacity-40'
    )}
  >
    <Text className={twMerge('text-default font-semibold text-[15px]', selected && 'text-link')}>
      {label}
    </Text>
  </Link>
)

/** What the picker opens for: more passages, or another one in place of `replace`. */
export type PickerTarget = { replace?: PassageRange }

/**
 * A passage by taps: the book, its first and last chapters, or the first and last verses of one
 * chapter. Adding keeps the sheet open on the book, for the next passage.
 */
export const PassagePicker = ({
  sheetRef,
  target,
  words,
  books,
  timeOf,
  onPick,
}: {
  sheetRef: RefObject<SheetRef | null>
  target: PickerTarget
  words: WordTable
  books: readonly number[]
  timeOf: (range: PassageRange) => string
  onPick: (range: PassageRange) => void
}) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const { replace } = target
  const [opened, setOpened] = useState(target)
  const [selection, setSelection] = useState<Selection>(EMPTY)
  const [added, setAdded] = useState(0)
  // Each opening is a new target, and starts from it.
  if (opened !== target) {
    setOpened(target)
    setSelection(replace ? selectionOf(words, replace) : EMPTY)
    setAdded(0)
  }
  const { book, chapters, inVerses, verses } = selection
  const change = (next: Partial<Selection>) => setSelection(current => ({ ...current, ...next }))
  const range = selectedRange(words, selection)
  const span = ordered(chapters)
  const count = book ? chaptersIn(words, book) : 0
  const oneChapter = !!span && span.from === span.to
  const wholeBook = !!span && span.from === 1 && span.to === count
  const nameOf = (number: number) => {
    const name = getBook(number)?.Nom
    return name ? t(name) : String(number)
  }
  const title = book ? nameOf(book) : t('customPlan.compose.chooseBook')
  const close = () => sheetRef.current?.dismiss()
  const openBook = (number: number) =>
    setSelection({
      ...EMPTY,
      book: number,
      chapters: chaptersIn(words, number) === 1 ? { first: 1 } : {},
    })
  const pick = () => {
    if (!range || !book) return
    onPick(range)
    if (replace) {
      close()
      return
    }
    setAdded(added + 1)
    openBook(book)
  }

  return (
    <Sheet
      ref={sheetRef}
      modalTitle={title}
      snapPoints={[1]}
      header={
        <SheetHeader
          title={title}
          subTitle={
            book
              ? t(inVerses ? 'customPlan.compose.versesHint' : 'customPlan.compose.chaptersHint')
              : undefined
          }
          hasBackButton={!!book}
          onBackPress={() => setSelection(EMPTY)}
          rightComponent={
            <Link
              onPress={close}
              accessibilityRole="button"
              className="h-[54px] justify-center px-[20px]"
            >
              <Text className="text-link font-semibold text-[15px]">
                {added
                  ? t('customPlan.compose.doneCount', { count: added })
                  : t('customPlan.compose.done')}
              </Text>
            </Link>
          }
        />
      }
      footer={props =>
        book ? (
          <SheetFooter {...props}>
            <Button fullWidth disabled={!range} onPress={pick}>
              {range
                ? t(replace ? 'customPlan.compose.replaceWith' : 'customPlan.compose.addPassage', {
                    passage: passageLabel(range, words, t),
                    time: timeOf(range),
                  })
                : t('customPlan.compose.add')}
            </Button>
          </SheetFooter>
        ) : null
      }
    >
      {/* Each level opens at its top. */}
      <SheetScrollView
        key={`${book}.${inVerses}`}
        contentContainerStyle={{
          padding: 20,
          gap: 18,
          maxWidth: 640,
          width: '100%',
          alignSelf: 'center',
        }}
      >
        {book ? (
          <>
            <Box className="flex-row gap-[8px]">
              {inVerses ? (
                <ModeButton
                  label={t('customPlan.compose.wholeChapter')}
                  selected={false}
                  onPress={() => change({ inVerses: false, verses: {} })}
                />
              ) : (
                <ModeButton
                  label={t('customPlan.compose.wholeBook')}
                  selected={wholeBook}
                  onPress={() => {
                    const all = bookRange(words, book)
                    change({ chapters: { first: 1, last: all.endChapter } })
                  }}
                />
              )}
              <ModeButton
                label={t('customPlan.compose.verses')}
                selected={inVerses}
                disabled={!oneChapter}
                onPress={() => change({ inVerses: true, verses: {} })}
              />
            </Box>
            {inVerses && span ? (
              <NumberGrid
                count={versesIn(words, book, span.from)}
                ends={verses}
                label={t('customPlan.compose.verse')}
                onPress={number => change({ verses: tapped(verses, number) })}
              />
            ) : (
              <NumberGrid
                count={count}
                ends={chapters}
                label={t('Chapitre')}
                onPress={number => change({ chapters: tapped(chapters, number) })}
              />
            )}
          </>
        ) : (
          BIBLE_PARTS.map(part => {
            const inPart = books.filter(number => getBiblePart(number) === part)
            if (!inPart.length) return null
            const { accent } = getBiblePartColors(part, theme)
            return (
              <Box key={part} className="gap-[8px]">
                <Box className="flex-row items-center gap-[6px]">
                  <Box
                    className="w-[8px] h-[8px] rounded-full"
                    style={{ backgroundColor: accent }}
                  />
                  <Text className="text-grey text-[13px]">{t(`customPlan.parts.${part}`)}</Text>
                </Box>
                <ChipRow>
                  {inPart.map(number => (
                    <Link
                      key={number}
                      onPress={() => openBook(number)}
                      accessibilityRole="button"
                      className="rounded-[12px] border-continuous px-[14px] py-[9px] bg-opacity5"
                    >
                      <Text className="text-default text-[15px]">{nameOf(number)}</Text>
                    </Link>
                  ))}
                </ChipRow>
              </Box>
            )
          })
        )}
      </SheetScrollView>
    </Sheet>
  )
}
