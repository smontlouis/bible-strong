import type { ReactNode } from 'react'
import type { StudyQuoteSource } from '../studyQuotes'

/** A text whose words can be quoted in the Study beside it (web). */
export default function StudyQuotable({
  children,
}: {
  source: StudyQuoteSource | undefined
  children: ReactNode
}) {
  return children
}
