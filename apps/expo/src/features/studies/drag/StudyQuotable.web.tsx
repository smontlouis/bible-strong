import type { ReactNode } from 'react'
import type { StudyQuoteSource } from '../studyQuotes'

/** A text whose words can be quoted in the Study beside it. */
export default function StudyQuotable({
  source,
  children,
}: {
  source: StudyQuoteSource | undefined
  children: ReactNode
}) {
  return (
    <div data-study-source={source && JSON.stringify(source)} style={{ display: 'contents' }}>
      {children}
    </div>
  )
}
