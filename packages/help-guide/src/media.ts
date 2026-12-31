import type { HelpCardFacts } from './guide'
import type { HelpLanguage } from './languages'

/**
 * The pictures and films of the cards, on the public media bucket. Each publication takes a new
 * folder: a file never changes once it is online.
 */
export const HELP_MEDIA_URL = 'https://media.bible-strong.app/help/v1'

/** The app was filmed in French and in English: the other languages see the English screens. */
export const helpMediaLanguage = (language: HelpLanguage) => (language === 'fr' ? 'fr' : 'en')

export const helpImageUrl = (card: Pick<HelpCardFacts, 'id'>, language: HelpLanguage) =>
  `${HELP_MEDIA_URL}/${helpMediaLanguage(language)}/${card.id}.webp`

export const helpVideoUrl = (card: Pick<HelpCardFacts, 'id'>, language: HelpLanguage) =>
  `${HELP_MEDIA_URL}/${helpMediaLanguage(language)}/${card.id}.mp4`
