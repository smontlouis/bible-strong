import { HELP_CARDS, type HelpCardFacts, type HelpFamilyId } from './guide'
import { HELP_LANGUAGES, type HelpLanguage } from './languages'

export * from './guide'
export * from './languages'
export * from './media'
export * from './search'

export type HelpCardText = { title: string; summary: string; steps: string[]; tip?: string }
export type HelpFamilyText = { id: string; title: string; summary: string }
export type HelpGuideText = { families: HelpFamilyText[]; cards: Record<string, HelpCardText> }

export type HelpCard = HelpCardFacts & HelpCardText
export type HelpFamily = { id: HelpFamilyId; title: string; summary: string; cards: HelpCard[] }
export type HelpGuide = { language: HelpLanguage; families: HelpFamily[] }

/** Each language is a module of its own: a reader loads the one they read. */
const TEXTS: Record<HelpLanguage, () => Promise<{ default: unknown }>> = {
  fr: () => import('./generated/fr.json'),
  en: () => import('./generated/en.json'),
  es: () => import('./generated/es.json'),
  pt: () => import('./generated/pt.json'),
  de: () => import('./generated/de.json'),
  it: () => import('./generated/it.json'),
  nl: () => import('./generated/nl.json'),
}

export const composeHelpGuide = (language: HelpLanguage, text: HelpGuideText): HelpGuide => ({
  language,
  families: text.families.map(family => ({
    ...family,
    id: family.id as HelpFamilyId,
    cards: HELP_CARDS.filter(card => card.family === family.id).map(card => ({
      ...card,
      ...text.cards[card.id],
    })),
  })),
})

export const loadHelpGuide = async (language: HelpLanguage): Promise<HelpGuide> => {
  const text = (await TEXTS[language]()).default as HelpGuideText
  return composeHelpGuide(language, text)
}

/** The guide's language for an interface language (`pt-BR`, `fr`): English when it has none. */
export const helpLanguageOf = (interfaceLanguage: string): HelpLanguage =>
  HELP_LANGUAGES.find(language => interfaceLanguage.startsWith(language)) ?? 'en'
