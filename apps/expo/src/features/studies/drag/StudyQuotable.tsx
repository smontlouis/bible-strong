import type { ReactNode } from 'react'
import type { StudyItemContent, StudyQuoteSource } from '../studyQuotes'

/** A text whose words can be quoted in the Study beside it (web). */
export default function StudyQuotable({
  children,
}: {
  source: StudyQuoteSource | undefined
  /** What its page is about, put in the Study by the key when no word is selected. */
  page?: StudyItemContent
  children: ReactNode
}) {
  return children
}
