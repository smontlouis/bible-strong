import { useVerseOfTheDay } from '~features/home/useVerseOfTheDay'
import {
  getVerseKeys,
  useVerseMeditation,
} from '~features/daily-reading/readings/useVerseMeditation'
import { useLocalReadingDate } from '~features/daily-reading/useDailyMeditation'
import type { ExperiencePassage } from './experienceContext'

/**
 * The verse of the day a Lectio or a prayer offers first: the one the home shows, from the verse
 * meditations, or the standalone verse of the day when there is no meditation for today.
 */
export function useTodaysVerse(): ExperiencePassage | null {
  const date = useLocalReadingDate(0)
  const meditation = useVerseMeditation(date)
  const standalone = useVerseOfTheDay(0)
  // `ISA.30.21` → book 23, chapter 30, verse 21.
  const keys = getVerseKeys(meditation.entry?.ref ?? '').map(key => key.split('-').map(Number))
  const [first, last] = [keys[0], keys.at(-1)]
  if (meditation.verse && first && last)
    return {
      book: first[0],
      chapter: first[1],
      startVerse: first[2],
      endVerse: last[2],
      reference: meditation.verse.label,
      version: meditation.version,
      text: meditation.verse.text.trim(),
    }
  if (standalone && !('error' in standalone))
    return {
      book: standalone.book,
      chapter: standalone.chapter,
      startVerse: standalone.verse,
      endVerse: standalone.verse,
      reference: standalone.title,
      version: standalone.version,
      text: standalone.content.trim(),
    }
  return null
}
