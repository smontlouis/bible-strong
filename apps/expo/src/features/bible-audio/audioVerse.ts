import type { BibleAudioProgress } from './types'

/**
 * The verse the audio is on. The device's voice says it; a recording only says its time, so the
 * verse is the one where the share of the chapter's words heard so far falls, as if read at an
 * even pace (a guess: a pause in the recording puts it a few seconds ahead).
 */
export const getAudioVerse = (
  progress: BibleAudioProgress | null,
  verses: { verse: number; words: number }[]
): number | undefined => {
  if (!progress || !verses.length) return undefined
  if (progress.kind === 'verses') return progress.verse
  if (!(progress.duration > 0)) return undefined
  const total = verses.reduce((sum, verse) => sum + verse.words, 0)
  if (!total) return undefined
  const heard = Math.min(1, Math.max(0, progress.position / progress.duration)) * total
  let words = 0
  for (const verse of verses) {
    words += verse.words
    if (words > heard) return verse.verse
  }
  return verses[verses.length - 1].verse
}
