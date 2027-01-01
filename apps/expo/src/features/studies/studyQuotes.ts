import type { RelationEndpoint } from '~features/studyRelations/domain'
import type { DeltaStatic, VerseBlockPayload } from './StudiesDOM/quill-types'
import type { StudyEntityEmbedPayload } from './studyEntityEmbeds'

/** The section of a commentary words were taken from: a press on its author opens it again. */
export type CommentaryQuoteOrigin = {
  type: 'commentary'
  projectionId: string
  book: number
  chapter: number
  sectionId: string
}

/** Who wrote what is quoted in a Study, and the passage it is about. */
export type StudyQuoteSource = {
  label: string
  origin?: CommentaryQuoteOrigin | { type: 'entity'; endpoint: RelationEndpoint }
  passage?: { title: string; verses: string[]; version?: string }
}

export type StudyQuote = { text: string; source: StudyQuoteSource }

/** What can be put in a Study in one piece: the card that opens it, or its words as a quotation. */
export type StudyItemContent = { payload: StudyEntityEmbedPayload } | { quote: StudyQuote }

export const getQuoteTitle = ({ label, passage }: StudyQuoteSource) =>
  [label, passage?.title].filter(Boolean).join(', ')

/**
 * Words taken from a text, as the block a verse makes: the words, where they come from, and what
 * opens it again. An application that does not know `source` shows a verse named by the title.
 */
export const createQuoteOperations = ({ text, source }: StudyQuote): DeltaStatic['ops'] => {
  const { label, origin, passage } = source
  const block: VerseBlockPayload = {
    title: getQuoteTitle(source),
    content: text
      .split(/\n+/u)
      .map(line => line.replace(/\s+/gu, ' ').trim())
      .filter(Boolean)
      .join('\n'),
    version: passage?.version ?? '',
    verses: passage?.verses ?? [],
    source: {
      label,
      ...(origin && { origin }),
      ...(passage && { reference: passage.title }),
    },
  }
  return [{ insert: { 'block-verse': block } }, { insert: '\n' }] as DeltaStatic['ops']
}

/** A note, a word, an article: the card that opens it. */
export const createEntityOperations = (payload: StudyEntityEmbedPayload): DeltaStatic['ops'] => [
  { insert: { 'block-entity': payload } },
  { insert: '\n' },
]

export const createItemOperations = (item: StudyItemContent): DeltaStatic['ops'] =>
  'quote' in item ? createQuoteOperations(item.quote) : createEntityOperations(item.payload)
