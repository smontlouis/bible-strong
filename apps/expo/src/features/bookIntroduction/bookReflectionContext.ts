import type { BibleTab } from '~state/tabs'
import type { ReadingContext } from '~features/study-assistant/conversations'
import { bibleContext } from '~features/study-assistant/resourceContext'
import type { BookIntroductionView } from './bookIntroductionView'

const MAX_CONTENT = 12000

/** A short answer as a sentence: its own final mark kept, a full stop otherwise. */
const sentence = (text: string) => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`)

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
  // French sets its colon apart, English does not.
  const colon = fr ? ' :' : ':'
  const lines = [
    `${fr ? 'Question d’ouverture posée au lecteur par Strobi' : 'Opening question Strobi asked the reader'}${colon} ${document.reflection}`,
    '',
    `${fr ? 'Introduction du livre de' : 'Introduction of the book of'} ${view.bookName}${colon}`,
    document.lead,
    `${view.labels.who} ${document.who.short}`,
    `${view.labels.forWhom} ${document.forWhom.short}`,
    `${view.labels.when} ${document.when.short}`,
    `${view.labels.why} ${sentence(document.why.short)} ${document.why.text}`,
    ...document.themes.map(theme => `${theme.title}${colon} ${theme.text}`),
  ]
  return {
    ...bibleContext(tab),
    content: lines.join('\n').slice(0, MAX_CONTENT),
    opening: document.reflection.slice(0, 500),
  }
}
