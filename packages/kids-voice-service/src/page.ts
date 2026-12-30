import { LEAD, levelsOf, RATE, type Letter, type Take } from './sound'
import { asked, wordsOf } from './script'

/** A page told: its file on the media host, and the seconds at which it says what. */
export type PageVoice = {
  file: [hash: string, bytes: number]
  /** The same for a slow connection. */
  light: [hash: string, bytes: number]
  /** With the silence before the next page. */
  seconds: number
  marks: Record<string, number>
  /** From the first word to the end of the last. */
  said: [start: number, end: number]
  /** When each word begins, in twentieths of a second from the one before. */
  words: number[]
  /** The hard sentences, left out with those of the page. */
  hard?: [start: number, end: number][]
}

type Word = { word: string; start: number; end: number }

const round = (seconds: number) => Math.round(seconds * 100) / 100

/** When each word is said. Throws when the voice was given another text. */
export const timed = (page: string, letters: Letter[]): Word[] => {
  const said = letters.map(({ text }) => (text.length === 1 ? text : '\uFFFD')).join('')
  let at = 0
  return wordsOf(page).map(({ word }) => {
    for (;;) {
      const found = said.indexOf(word, at)
      if (found < 0) throw new Error(`KIDS_VOICE_TEXT: ${word}`)
      at = found + word.length
      // A word inside a direction is not said.
      const before = said.slice(0, found)
      if (before.lastIndexOf('[') <= before.lastIndexOf(']'))
        return { word, start: letters[found].start, end: letters[at - 1].end }
    }
  })
}

/** Throws when a page could never be told, before its voice is paid for. */
export const tellable = (page: string) =>
  void timed(
    page,
    [...asked(page)].map(text => ({ text, start: 0, end: 0 }))
  )

/** Just inside the longest silence between two moments: the voice can stop there without cutting a word. */
const quiet = (levels: number[], start: number, end: number) => {
  const first = Math.max(0, Math.round(start * 100))
  const span = levels.slice(first, Math.max(Math.round(end * 100), first + 10))
  if (!span.length) return levels.length / 100
  const limit = Math.max(-38, Math.min(...span) + 4)
  let best = { length: 0, from: 0 }
  let since = -1
  for (let index = 0; index <= span.length; index += 1) {
    if (index < span.length && span[index] <= limit) {
      if (since < 0) since = index
    } else {
      if (since >= 0 && index - since > best.length) best = { length: index - since, from: since }
      since = -1
    }
  }
  return (first + best.from + Math.min(4, Math.floor(best.length / 2))) / 100
}

/**
 * A mark set before a word falls on it; after a word, or where the voice waits, in the silence
 * between the two.
 */
const marksOf = (page: string, words: Word[], levels: number[], waits: string[]) => {
  const isSaid = ({ word }: Word) => /[\p{L}\p{N}]/u.test(word)
  const over = Math.min(levels.length - 2, levels.findLastIndex(level => level > -38) + 4) / 100
  const between = (place: number) => {
    const before = words.slice(0, place).findLast(isSaid)
    const after = words.slice(place).find(isSaid)
    if (!after) return over
    // From the last third of the word before: « Hee-haw » has a silence of its own.
    const start = before ? Math.max((before.start + 2 * before.end) / 3, before.end - 0.25) : 0
    return quiet(levels, start, after.start + 0.12)
  }
  const marks: Record<string, number> = {}
  wordsOf(page).forEach(({ before, after }, place) => {
    for (const name of before)
      marks[name] = round(waits.includes(name) ? between(place) : words[place].start)
    for (const name of after) marks[name] = round(between(place + 1))
  })
  return marks
}

/** Everything the player needs of a page, but its file. */
export const describe = (
  page: string,
  { samples, letters }: Take,
  waits: string[],
  hard: [start: number, end: number][] = []
): Omit<PageVoice, 'file' | 'light'> => {
  const words = timed(page, letters)
  const last = words[words.length - 1]
  let before = 0
  return {
    seconds: round(samples.length / RATE),
    marks: marksOf(page, words, levelsOf(samples), waits),
    said: [LEAD, round(last.end)],
    words: words.map(({ start }) => {
      const step = Math.round(start * 20) - before
      before += step
      return step
    }),
    ...(hard.length && {
      hard: hard.map(([from, to]): [number, number] => [
        round(words[from].start),
        round(words[to]?.start ?? last.end),
      ]),
    }),
  }
}
