import type { ReactNode } from 'react'
import type { StudyItemContent } from '../studyQuotes'

/** What can be put in the Study beside it (web). */
export default function StudyItem({
  children,
}: {
  item: StudyItemContent | undefined
  /** What its page is about: the key of the verses puts it in the Study too. */
  isPage?: boolean
  children: ReactNode
}) {
  return children
}
