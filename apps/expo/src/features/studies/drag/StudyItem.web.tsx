import type { ReactNode } from 'react'
import type { StudyItemContent } from '../studyQuotes'

/** What can be put in the Study beside it: a note of a list, a commentary, the heading of a word. */
export default function StudyItem({
  item,
  isPage,
  children,
}: {
  item: StudyItemContent | undefined
  /** What its page is about: the key of the verses puts it in the Study too. */
  isPage?: boolean
  children: ReactNode
}) {
  const data = item && JSON.stringify(item)
  return (
    <div
      data-study-item={data}
      data-study-page={isPage ? data : undefined}
      style={{ display: 'contents' }}
    >
      {children}
    </div>
  )
}
