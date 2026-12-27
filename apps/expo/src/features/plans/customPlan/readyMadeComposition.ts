import { BIBLE_PARTS, getBiblePart } from '~themes/bibleBookColors'
import { CHRONOLOGICAL_PERIODS } from './chronology'
import { EMPTY_COMPOSITION, type Composition } from './composition'
import type { WordTable } from './generator'
import { bookRange, chapterRange, type PassageRange } from './passages'

const isRange = (entry: unknown): entry is readonly [number, number, number] => Array.isArray(entry)

/** A list to start from: the whole Bible in one order, grouped by period or by part. */
export const readyMadeComposition = (
  words: WordTable,
  order: 'canonical' | 'chronological',
  books: readonly number[]
): Composition => {
  const groups: { name: string; ranges: PassageRange[] }[] =
    order === 'canonical'
      ? BIBLE_PARTS.map(part => ({
          name: `customPlan.parts.${part}`,
          ranges: books
            .filter(book => getBiblePart(book) === part)
            .map(book => bookRange(words, book)),
        }))
      : CHRONOLOGICAL_PERIODS.map(({ period, entries }) => ({
          name: `customPlan.periods.${period}`,
          ranges: entries.flatMap(entry => {
            if (isRange(entry))
              return books.includes(entry[0]) ? [chapterRange(words, ...entry)] : []
            return typeof entry === 'number' && books.includes(entry)
              ? [bookRange(words, entry)]
              : []
          }),
        }))
  const kept = groups.filter(({ ranges }) => ranges.length)
  let id = 0
  return {
    ...EMPTY_COMPOSITION,
    spread: 'days',
    groups: kept.map(({ name }) => name),
    lines: kept.flatMap(({ ranges }, group) =>
      ranges.map(range => ({ ...range, id: (id += 1), group }))
    ),
  }
}
