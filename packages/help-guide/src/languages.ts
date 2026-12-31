export const HELP_LANGUAGES = ['fr', 'en', 'es', 'pt', 'de', 'it', 'nl'] as const
export type HelpLanguage = (typeof HELP_LANGUAGES)[number]
