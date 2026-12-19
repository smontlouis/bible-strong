import { useAtomValue } from 'jotai/react'
import { atom } from 'jotai/vanilla'
import { useMemo } from 'react'
import type { Verse } from '~common/types'
import { countVerseWords } from '~features/bible/BibleDOM/readingMeter'
import { getAudioVerse } from './audioVerse'
import { bibleAudioFollowingTabIdAtom, bibleAudioProgressAtom, bibleAudioStateAtom } from './atoms'

/**
 * Reading mode: the verse the audio is on, while it plays the chapter on the page of the tab that
 * follows it; undefined otherwise. It changes once a verse, not with each tick of the player.
 */
export const useAudioVerse = ({
  enabled,
  tabId,
  version,
  book,
  chapter,
  verses,
}: {
  enabled: boolean
  tabId: string
  version: string
  book: number
  chapter: number
  verses: Verse[]
}) => {
  const verseAtom = useMemo(() => {
    const counts = verses.map(verse => ({
      verse: Number(verse.Verset),
      words: countVerseWords(verse.Texte),
    }))
    return atom(get => {
      if (!enabled || get(bibleAudioFollowingTabIdAtom) !== tabId) return undefined
      const { passage, status } = get(bibleAudioStateAtom)
      if (
        status !== 'playing' ||
        !passage ||
        passage.version !== version ||
        passage.book.Numero !== book ||
        passage.chapter !== chapter
      )
        return undefined
      return getAudioVerse(get(bibleAudioProgressAtom), counts)
    })
  }, [enabled, tabId, version, book, chapter, verses])
  return useAtomValue(verseAtom)
}
