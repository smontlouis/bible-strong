import { createStudyEntityEmbedPayload } from '~features/studies/studyEntityEmbeds'
import { createNoteEndpoint } from '~features/studyRelations/endpoints'

/** The note as a card of a Study, which opens it. */
export const createNoteStudyPayload = (noteId: string, title: string, description?: string) =>
  createStudyEntityEmbedPayload({
    endpoint: createNoteEndpoint(noteId, title),
    title,
    ...(description && { description }),
  })
