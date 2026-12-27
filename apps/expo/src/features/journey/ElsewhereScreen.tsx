import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWindowDimensions } from 'react-native'
import { useDispatch, useSelector } from 'react-redux'

import Header from '~common/Header'
import Box, { HStack, VStack } from '~common/ui/Box'
import Button from '~common/ui/Button'
import Container from '~common/ui/Container'
import ScrollView from '~common/ui/ScrollView'
import SegmentedControl from '~common/ui/SegmentedControl'
import Text from '~common/ui/Text'
import {
  emptyActivityYear,
  getElsewhereWrites,
  mergeActivityYears,
} from '~features/reading-journal/journalModel'
import { recordElsewhere } from '~redux/modules/activity'
import type { RootState } from '~redux/modules/reducer'

import { chapterKey, deriveChapters } from './activity'
import BibleMap, { BIBLE, countBible } from './BibleMap'
import {
  changesOf,
  chaptersHeld,
  chaptersSettled,
  ELSEWHERE_DAYS,
  type ElsewhereDay,
  heldAfter,
  pickBook,
  picksForDay,
  togglePick,
} from './elsewhere'
import { useJourneyToday } from './useJourneyToday'

const CONTENT_MAX = 600
const CONTENT_PADDING = 20

const bookKeys = (book: number) =>
  Array.from({ length: BIBLE.find(item => item.Numero === book)?.Chapitres ?? 0 }, (_, index) =>
    chapterKey(book, index + 1)
  )

/**
 * « J'ai lu ailleurs » (ADR-0132): the map of « Lecture » where a tap marks a chapter instead of
 * opening it, a day, and Valider. The map shows what it will be once saved; the chapters the day
 * holds are ringed. Nothing is written before Valider: Back leaves the journal as it was.
 */
const ElsewhereScreen = () => {
  const { t } = useTranslation()
  const router = useRouter()
  const dispatch = useDispatch()
  const window = useWindowDimensions()
  const today = useJourneyToday()
  const journal = useSelector((state: RootState) => state.activity.journal)
  const [day, setDay] = useState<ElsewhereDay>('today')
  const [picks, setPicks] = useState<ReadonlySet<string>>(new Set())
  const [measured, setMeasured] = useState<number>()
  const width = measured ?? Math.min(window.width, CONTENT_MAX) - 2 * CONTENT_PADDING

  const held = chaptersHeld(journal, day, today)
  const settled = chaptersSettled(journal, day, today)
  const changes = changesOf(journal, picks, day, today)

  // The journal as it will be, for the map only.
  const writes = getElsewhereWrites(journal, changes, new Date(0).toISOString())
  const preview = { ...journal }
  for (const [year, write] of Object.entries(writes))
    preview[year] = mergeActivityYears(journal[year] ?? emptyActivityYear(), write)
  const chapters = deriveChapters(Object.values(preview))
  const map = countBible(chapters, heldAfter(held, picks))

  const added = [...picks].filter(key => !held.has(key)).length
  const removed = picks.size - added
  const summary = [
    added > 0 && t('journey.elsewhere.added', { count: added }),
    removed > 0 && t('journey.elsewhere.removed', { count: removed }),
  ].filter(Boolean)

  const chooseDay = (next: ElsewhereDay) => {
    setPicks(picksForDay(journal, picks, day, next, today))
    setDay(next)
  }

  const bookAction = (book: number) => {
    const next = pickBook(picks, bookKeys(book), held, settled)
    return (
      next && {
        label: t(next.marks ? 'journey.elsewhere.wholeBook' : 'journey.elsewhere.clearBook'),
        onPress: () => setPicks(next.picks),
      }
    )
  }

  const save = () => {
    dispatch(recordElsewhere({ changes, at: new Date().toISOString() }))
    router.back()
  }

  return (
    <Container className="bg-canvas" reserveBottom>
      <Header hasBackButton title={t('journey.elsewhere.title')} />
      <ScrollView
        backgroundColor="canvas"
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 40 }}
      >
        <Box className="w-full max-w-[600px] self-center px-[20px]">
          <Box
            onLayout={event => {
              const next = Math.round(event.nativeEvent.layout.width)
              if (next !== measured) setMeasured(next)
            }}
          >
            <BibleMap
              chapters={chapters}
              map={map}
              width={width}
              onPressChapter={(book, chapter) =>
                setPicks(togglePick(picks, chapterKey(book, chapter), settled))
              }
              bookAction={bookAction}
            />
          </Box>
        </Box>
      </ScrollView>
      <Box className="bg-reverse">
        <VStack className="w-full max-w-[600px] self-center gap-[14px] px-[20px] pt-[14px] pb-[14px]">
          <SegmentedControl<ElsewhereDay>
            options={ELSEWHERE_DAYS.map(value => ({
              value,
              label: t(`journey.elsewhere.day.${value}`),
            }))}
            value={day}
            onChange={chooseDay}
          />
          <HStack className="items-center justify-between gap-[12px]">
            <VStack className="flex-1 min-w-0 gap-[2px]">
              <Text className="text-[15px] font-semibold">
                {summary.length ? summary.join(' · ') : t('journey.elsewhere.pick')}
              </Text>
              <Text className="text-[13px] text-grey">
                {t(day === 'before' ? 'journey.elsewhere.offStreak' : 'journey.elsewhere.inStreak')}
              </Text>
            </VStack>
            <Button onPress={save} disabled={!changes.length}>
              {t('journey.elsewhere.save')}
            </Button>
          </HStack>
        </VStack>
      </Box>
    </Container>
  )
}

export default ElsewhereScreen
