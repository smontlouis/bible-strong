import type {
  CommentaryCatalogEntry,
  CommentaryLanguage,
} from '@bible-strong/resource-catalog/commentaries'
import { resourcePassageInBible } from '~features/resources/resourceNumbering'
import type { StudyItemContent, StudyQuoteSource } from '~features/studies/studyQuotes'
import verseToReference from '~helpers/verseToReference'
import { formatCommentaryExcerpt } from './commentaryExcerpt'
import { createCommentaryProjectionId } from './commentarySelection'
import { commentaryHtmlToText } from './shareCommentary'

type CommentaryQuoteOptions = {
  entry: Pick<CommentaryCatalogEntry, 'id' | 'publicationId' | 'author'>
  language: CommentaryLanguage
  book: number
  chapter: number
  section: { id: string; rangeStartVerse: number; rangeEndVerse: number }
  version: string
  /** Its passage, when it is known in the numbering of that Bible. */
  passage?: { book: number; chapter: number; startVerse: number; endVerse: number }
}

/** What a Study keeps of a section quoted: its author, and its passage in the Bible being read. */
export const getCommentaryQuoteSource = ({
  entry,
  language,
  book,
  chapter,
  section,
  version,
  passage: readPassage,
}: CommentaryQuoteOptions): StudyQuoteSource => {
  const { id: sectionId, rangeStartVerse: startVerse, rangeEndVerse: endVerse } = section
  const passage =
    startVerse > 0
      ? (readPassage ??
        resourcePassageInBible(
          { book, chapter, startVerse, endVerse },
          `commentary:${entry.publicationId}`,
          version
        ))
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

/** The length an index gives of a section: its block is the same from a list and from its page. */
const EXCERPT_LENGTH = 150

/** A whole section in a Study: its first words, which open the rest. */
export const getCommentaryStudyItem = ({
  section,
  ...options
}: Omit<CommentaryQuoteOptions, 'section'> & {
  section: CommentaryQuoteOptions['section'] & ({ content: string } | { preview: string })
}): StudyItemContent => ({
  quote: {
    source: getCommentaryQuoteSource({ section, ...options }),
    text: formatCommentaryExcerpt(
      'content' in section ? commentaryHtmlToText(section.content) : section.preview,
      EXCERPT_LENGTH
    ),
  },
})
