import { trackAnalyticsEvent } from '~helpers/analytics'
import type { TFunction } from 'i18next'
import { requestAssistantConversation } from '~features/study-assistant/assistantLaunch'
import { experienceReadingContext } from './experienceContext'
import type { StrobiExperienceId } from './experiences'
import { experienceWords } from './useExperienceAnswer'

/**
 * Opens Strobi on a new conversation of the experience: its opening shows at once, written by
 * the app and never sent, and the conversation keeps the experience's name in the history.
 */
export function launchStrobiExperience(
  id: StrobiExperienceId,
  t: TFunction,
  language: 'fr' | 'en'
) {
  void trackAnalyticsEvent('strobi_experience_started', { experience: id })
  const words = experienceWords(id, t)
  requestAssistantConversation(experienceReadingContext({ id, language, words }), words.title)
}
