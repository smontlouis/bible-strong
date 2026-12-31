import type {
  CommentaryCatalogEntry,
  CommentaryLanguage,
} from '@bible-strong/resource-catalog/commentaries'
import { resourcePassageInBible } from '~features/resources/resourceNumbering'
import type { StudyQuoteSource } from '~features/studies/studyQuotes'
import verseToReference from '~helpers/verseToReference'
import { createCommentaryProjectionId } from './commentarySelection'

/** What a Study keeps of a section quoted: its author, and its passage in the Bible being read. */
export const getCommentaryQuoteSource = ({
  entry,
  language,
  book,
  chapter,
  section,
  version,
}: {
  entry: Pick<CommentaryCatalogEntry, 'id' | 'publicationId' | 'author'>
  language: CommentaryLanguage
  book: number
  chapter: number
  section: { id: string; rangeStartVerse: number; rangeEndVerse: number }
  version: string
}): StudyQuoteSource => {
  const { id: sectionId, rangeStartVerse: startVerse, rangeEndVerse: endVerse } = section
  const passage =
    startVerse > 0
      ? resourcePassageInBible(
          { book, chapter, startVerse, endVerse },
          `commentary:${entry.publicationId}`,
          version
        )
      : undefined
  const verses =
    passage &&
    Array.from(
      { length: passage.endVerse - passage.startVerse + 1 },
      (_, index) => `${passage.book}-${passage.chapter}-${passage.startVerse + index}`
    )
  return {
    label: entry.author,
    origin: {
      type: 'commentary',
      projectionId: createCommentaryProjectionId(entry.id, language),
      book,
      chapter,
      sectionId,
    },
    ...(verses && { passage: { title: verseToReference(verses), verses, version } }),
  }
}
