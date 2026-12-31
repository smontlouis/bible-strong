import type { ReactNode } from 'react'
import type { StudyEntityEmbedPayload } from '../studyEntityEmbeds'

/** What can be dragged to the Study beside it (web). */
export default function StudyItem({
  children,
}: {
  payload: StudyEntityEmbedPayload | undefined
  children: ReactNode
}) {
  return children
}
