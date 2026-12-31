import type { RelationEndpoint } from '~features/studyRelations/domain'
import type { DeltaStatic } from './StudiesDOM/quill-types'
import { getStudyEntityTypeLabel, type StudyEntityEmbedPayload } from './studyEntityEmbeds'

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

const originAttributes = ({ label, origin }: StudyQuoteSource) => {
  if (!origin) return undefined
  if (origin.type === 'commentary') return { 'inline-source': origin }
  const display = { typeLabel: getStudyEntityTypeLabel(origin.endpoint), title: label }
  const payload: StudyEntityEmbedPayload = {
    schemaVersion: 1,
    endpoint: origin.endpoint,
    fallback: display,
    display,
  }
  return { 'inline-entity': payload }
}

/** Words taken from a text, as a quotation whose last line says where they come from. */
export const createQuoteOperations = (
  text: string,
  source: StudyQuoteSource
): DeltaStatic['ops'] => {
  const endOfLine = { insert: '\n', attributes: { blockquote: true } }
  const { label, passage } = source
  const attributes = originAttributes(source)
  return [
    ...text
      .split(/\n+/u)
      .map(line => line.replace(/\s+/gu, ' ').trim())
      .filter(Boolean)
      .flatMap(line => [{ insert: line }, endOfLine]),
    { insert: '— ' },
    { insert: label, ...(attributes && { attributes }) },
    ...(passage
      ? [{ insert: ', ' }, { insert: passage.title, attributes: { 'inline-verse': passage } }]
      : []),
    endOfLine,
  ] as DeltaStatic['ops']
}

/** A note, a word, an article: the card that opens it. */
export const createEntityOperations = (payload: StudyEntityEmbedPayload): DeltaStatic['ops'] => [
  { insert: { 'block-entity': payload } },
  { insert: '\n' },
]
