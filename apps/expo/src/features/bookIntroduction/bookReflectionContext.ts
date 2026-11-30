import type { BookIntroductionDocument } from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import type { BibleTab } from '~state/tabs'
import type { ReadingContext } from '~features/study-assistant/conversations'
import { bibleContext } from '~features/study-assistant/resourceContext'
import type { BookIntroductionLabels, BookIntroductionView } from './bookIntroductionView'

const MAX_CONTENT = 12000

/** A short answer as a sentence: its own final mark kept, a full stop otherwise. */
const sentence = (text: string) => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`)

type IntroductionLabels = Pick<BookIntroductionLabels, 'who' | 'forWhom' | 'when' | 'why'>

/** What Strobi reads of a Book introduction: its lead, the four answers and the themes. */
const introductionLines = (
  document: BookIntroductionDocument,
  bookName: string,
  labels: IntroductionLabels
) => {
  const fr = document.language === 'fr'
  // French sets its colon apart, English does not.
  const colon = fr ? ' :' : ':'
  return [
    `${fr ? 'Introduction du livre de' : 'Introduction of the book of'} ${bookName}${colon}`,
    document.lead,
    `${labels.who} ${document.who.short}`,
    `${labels.forWhom} ${document.forWhom.short}`,
    `${labels.when} ${document.when.short}`,
    `${labels.why} ${sentence(document.why.short)} ${document.why.text}`,
    ...document.themes.map(theme => `${theme.title}${colon} ${theme.text}`),
  ]
}

/**
 * Strobi's context while the reader shows a Book introduction (ADR-0121): the book, before any
 * chapter, with the introduction the reader has in front of them.
 */
export function bookIntroductionContext(
  tab: BibleTab,
  document: BookIntroductionDocument,
  bookName: string,
  labels: IntroductionLabels
): ReadingContext {
  return {
    ...bibleContext(tab),
    content: introductionLines(document, bookName, labels).join('\n').slice(0, MAX_CONTENT),
  }
}

/**
 * The conversation a reader opens from « Pour méditer » at the end of a Book introduction
 * (ADR-0121): the book, before any chapter, with the question Strobi asked as its first line, and
 * the introduction the reader just read. The question is not a message: the reader answers it.
 */
export function bookReflectionContext(
  tab: BibleTab,
  view: Extract<BookIntroductionView, { status: 'ready' }>
): ReadingContext | null {
  const { document } = view
  if (!document.reflection) return null
  const fr = document.language === 'fr'
  const colon = fr ? ' :' : ':'
  const lines = [
    `${fr ? 'Question d’ouverture posée au lecteur par Strobi' : 'Opening question Strobi asked the reader'}${colon} ${document.reflection}`,
    '',
    ...introductionLines(document, view.bookName, view.labels),
  ]
  return {
    ...bibleContext(tab),
    content: lines.join('\n').slice(0, MAX_CONTENT),
    opening: document.reflection.slice(0, 500),
  }
}
