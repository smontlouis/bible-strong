import type { ReactNode } from 'react'
import type { StudyEntityEmbedPayload } from '../studyEntityEmbeds'

/** What can be dragged to the Study beside it: a note of a list, the heading of a word. */
export default function StudyItem({
  payload,
  children,
}: {
  payload: StudyEntityEmbedPayload | undefined
  children: ReactNode
}) {
  return (
    <div data-study-item={payload && JSON.stringify(payload)} style={{ display: 'contents' }}>
      {children}
    </div>
  )
}
