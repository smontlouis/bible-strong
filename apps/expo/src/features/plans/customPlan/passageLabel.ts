import type { TFunction } from 'i18next'
import { getBook } from '~helpers/bibleBookCatalog'
import type { WordTable } from './generator'
import { chaptersIn, isWholeChapters, type PassageRange } from './passages'

/** "Ruth", "Psaumes 2-4", "Jean 3:1-21", "Jérémie 1:4 – 3:5". */
export const passageLabel = (range: PassageRange, words: WordTable, t: TFunction): string => {
  const { book, startChapter, startVerse, endChapter, endVerse } = range
  const known = getBook(book)?.Nom
  const name = known ? t(known) : String(book)
  if (isWholeChapters(words, range)) {
    if (startChapter === 1 && endChapter === chaptersIn(words, book)) return name
    return startChapter === endChapter
      ? `${name} ${startChapter}`
      : `${name} ${startChapter}-${endChapter}`
  }
  const start = `${name} ${startChapter}:${startVerse}`
  if (startChapter !== endChapter) return `${start} – ${endChapter}:${endVerse}`
  return startVerse === endVerse ? start : `${start}-${endVerse}`
}
