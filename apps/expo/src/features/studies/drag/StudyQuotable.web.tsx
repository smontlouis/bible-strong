import type { ReactNode } from 'react'
import type { StudyItemContent, StudyQuoteSource } from '../studyQuotes'

/** A text whose words can be quoted in the Study beside it. */
export default function StudyQuotable({
  source,
  page,
  children,
}: {
  source: StudyQuoteSource | undefined
  /** What its page is about, put in the Study by the key when no word is selected. */
  page?: StudyItemContent
  children: ReactNode
}) {
  return (
    <div
      data-study-source={source && JSON.stringify(source)}
      data-study-page={page && JSON.stringify(page)}
      style={{ display: 'contents' }}
    >
      {children}
    </div>
  )
}
