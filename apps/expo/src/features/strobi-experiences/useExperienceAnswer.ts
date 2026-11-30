import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { ReadingContext } from '~features/study-assistant/conversations'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { loadBibleVerseTexts } from '~features/resources/resourceQueries'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import {
  chosenPassage,
  experienceLanguage,
  experienceOf,
  experienceReadingContext,
  type ExperiencePassage,
  type ExperienceWords,
} from './experienceContext'
import {
  experienceKeys,
  getStrobiExperience,
  replyKey,
  type StrobiExperienceId,
} from './experiences'
import { passageFromReference, withPassageText } from './experiencePassage'

/** An experience's words in the reader's language. */
export const experienceWords = (id: StrobiExperienceId, t: TFunction): ExperienceWords => {
  const keys = experienceKeys(id)
  return {
    title: t(keys.title),
    lines: keys.lines.map(key => t(key)),
    replies: getStrobiExperience(id).replies.map(reply => t(replyKey(id, reply))),
  }
}

/**
 * Reads the reader's first answer to an experience: the pin it goes with, now holding the passage
 * the answer names (« Romains 8:28 », « Luc 15 »), with its text for a Lectio or a prayer. An answer
 * that names none, or a pin that already holds one, leaves the pin as it is.
 */
export function useExperienceAnswer() {
  const { t } = useTranslation()
  const resources = useResourceAccess()
  const version = useDefaultBibleVersion()
  const withPassage = (pin: ReadingContext, passage: ExperiencePassage) => {
    const id = experienceOf(pin)!
    return experienceReadingContext({
      id,
      language: experienceLanguage(pin),
      words: experienceWords(id, t),
      passage,
    })
  }
  const resolve = async (text: string, pin: ReadingContext): Promise<ReadingContext> => {
    const id = experienceOf(pin)
    if (!id || chosenPassage(pin) || !getStrobiExperience(id).namesPassage) return pin
    const language = experienceLanguage(pin)
    const found = passageFromReference(text, language)
    if (!found) return pin
    return withPassage(
      pin,
      await withPassageText(
        found,
        version,
        (versionId, keys) => loadBibleVerseTexts(resources, versionId, keys),
        language
      )
    )
  }
  return { resolve, withPassage }
}
