import type { CommentaryCatalogEntry, CommentaryLanguage } from './commentaryCatalog'

/** The languages a commentary can be translated into: those of the application. */
export const COMMENTARY_TRANSLATION_LANGUAGES = ['fr', 'en', 'es', 'pt', 'de', 'it', 'nl'] as const
export type CommentaryTranslationLanguage = (typeof COMMENTARY_TRANSLATION_LANGUAGES)[number]

export const isCommentaryTranslationLanguage = (
  language: string
): language is CommentaryTranslationLanguage =>
  COMMENTARY_TRANSLATION_LANGUAGES.some(known => known === language)

/** In the public domain. Another free licence asks for its name to be shown. */
export const isPublicDomain = ({ rights }: Pick<CommentaryCatalogEntry, 'rights'>) =>
  rights === 'Domaine public'

/**
 * Whether the rights of a work let it be translated: the public domain, and the Creative Commons
 * licences that allow adaptations and uses for money. A work whose rights are reserved waits for the
 * written agreement of its owner.
 */
const isFreeToTranslate = (entry: Pick<CommentaryCatalogEntry, 'rights'>) =>
  isPublicDomain(entry) ||
  (/\bCC(0|[ -]BY)\b/u.test(entry.rights) && !/\b(NC|ND)\b/u.test(entry.rights))

/** Whether a section in `source` may be translated into `target`, which has no edition of it. */
export const canTranslateCommentary = (
  entry: Pick<CommentaryCatalogEntry, 'rights' | 'languages'>,
  source: CommentaryLanguage,
  target: string
) =>
  isCommentaryTranslationLanguage(target) &&
  entry.languages.includes(source) &&
  !entry.languages.some(language => language === target) &&
  isFreeToTranslate(entry)
