import type { TFunction } from 'i18next'
import type { TabItem } from '~state/tabs'

/** The name of a Tab in a sentence: a commentary bears the title of its passage, as a Bible does. */
export const getSpokenTabTitle = (tab: TabItem, t: TFunction) =>
  tab.type === 'commentary' ? `${t('Commentaires')} · ${tab.title}` : tab.title
