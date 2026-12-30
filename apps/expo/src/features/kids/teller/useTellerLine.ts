import { useAtomValue } from 'jotai'

import { useKidsLanguage } from '~state/resourcesLanguage'

import type { KidsStory } from '../kidsCatalog'
import type { KidsDocument } from '../kidsFormat'
import { toldWordsAtom } from '../listen/telling'
import { useKidsMoods } from '../useKidsCatalog'
import { NO_LINE, tellerLine } from './line'

export const useTellerLine = (
  story: KidsStory,
  texts: string[],
  document: KidsDocument | undefined
) => {
  const [language] = useKidsLanguage()
  const starts = useAtomValue(toldWordsAtom)
  const moods = useKidsMoods(story, document)
  return starts ? tellerLine(texts, starts, moods, language) : NO_LINE
}
