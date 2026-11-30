import { useTranslation } from 'react-i18next'

import type { ReadingContext } from '~features/study-assistant/conversations'
import { bibleContext } from '~features/study-assistant/resourceContext'
import useLanguage from '~helpers/useLanguage'
import { isBookIntroduction } from '~state/bibleTabRecipes'
import type { BibleTab } from '~state/tabs'
import { bookIntroductionContext } from './bookReflectionContext'
import { useBookIntroduction } from './useBookIntroduction'

/**
 * What Strobi knows of a Bible tab: its passage, or, while it shows a Book introduction, the
 * introduction itself once read (ADR-0121). The query is the one the page reads: no second load.
 */
export const useBibleReadingContext = (tab: BibleTab): ReadingContext => {
  const { t } = useTranslation()
  const language = useLanguage() === 'fr' ? 'fr' : 'en'
  const isIntroduction = isBookIntroduction(tab.data)
  const { data: document } = useBookIntroduction(
    tab.data.selectedBook.Numero,
    language,
    isIntroduction
  )
  if (!isIntroduction || !document) return bibleContext(tab)
  return bookIntroductionContext(tab, document, t(tab.data.selectedBook.Nom), {
    who: t('bookIntroduction.who'),
    forWhom: t('bookIntroduction.forWhom'),
    when: t('bookIntroduction.when'),
    why: t('bookIntroduction.why'),
  })
}
