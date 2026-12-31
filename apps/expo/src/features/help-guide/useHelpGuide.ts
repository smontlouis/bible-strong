import {
  helpLanguageOf,
  loadHelpGuide,
  type HelpCard,
  type HelpFamily,
  type HelpGuide,
} from '@bible-strong/help-guide'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useJourneyPrototypeEnabled } from '~features/journey/useJourney'

/** The guide in the reader's language, without what is not open to them yet. */
export const useHelpGuide = (): HelpGuide | undefined => {
  const { i18n } = useTranslation()
  const language = helpLanguageOf(i18n.language)
  const journeyOpen = useJourneyPrototypeEnabled()
  const { data } = useQuery({
    queryKey: ['help-guide', language],
    queryFn: () => loadHelpGuide(language),
    // The texts come with the application: nothing to ask the network, nor to ask twice.
    networkMode: 'always',
    staleTime: Infinity,
  })
  if (!data || journeyOpen) return data
  return { ...data, families: data.families.filter(family => family.id !== 'journey') }
}

export const findHelpCard = (
  guide: HelpGuide | undefined,
  id: string | undefined
): { family: HelpFamily; card: HelpCard; next?: HelpCard } | undefined => {
  for (const family of guide?.families ?? []) {
    const index = family.cards.findIndex(card => card.id === id)
    if (index !== -1) return { family, card: family.cards[index], next: family.cards[index + 1] }
  }
}
