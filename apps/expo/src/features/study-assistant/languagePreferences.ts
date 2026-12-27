import { type AppLanguage, isAppLanguage } from '@bible-strong/ai-contract/contract'
import { DEFAULT_BIBLE_VERSIONS } from '~helpers/languageUtils'

/**
 * The interface language Strobi falls back on (2026-12-20): one of the seven, English otherwise.
 * The reader's own prose still decides the answer's language.
 */
export function assistantAppLanguage(language: string): AppLanguage {
  const code = language.toLowerCase().slice(0, 2)
  return isAppLanguage(code) ? code : 'en'
}

/** Keep reading context, normal Bible and Strong Bible preferences independent. */
export function assistantLanguagePreferences(
  language: string,
  defaultBibleVersion?: string,
  readingBibleVersion?: string,
  defaultStrongBibleVersion?: string
) {
  const appLanguage = assistantAppLanguage(language)
  // The Strong Bibles are LSG and KJV: every interface but French reads the English one.
  const strongDefault = appLanguage === 'fr' ? 'LSG' : 'KJV'
  return {
    appLanguage,
    defaultBibleVersion: defaultBibleVersion || DEFAULT_BIBLE_VERSIONS[appLanguage],
    defaultStrongBibleVersion: defaultStrongBibleVersion || strongDefault,
    ...(readingBibleVersion ? { readingBibleVersion } : {}),
  } as const
}

/**
 * The languages a service older than ADR-0131 (2026-12-20) accepts; it answers 400 to any other,
 * so a question in another language goes again in English, the language it fell back on before.
 */
export const LEGACY_SERVICE_LANGUAGES: readonly AppLanguage[] = ['fr', 'en']

/** Use a uniquely known source edition for ordinary links, never a guessed global default. */
export function responseBibleVersion(
  sources: import('@bible-strong/ai-contract/contract').StudySource[] = [],
  widgets: import('@bible-strong/ai-contract/contract').StudyWidget[] = []
) {
  const versions = new Set(
    [
      ...sources.filter(source => source.kind === 'passage').map(source => source.version),
      ...widgets.flatMap(widget =>
        'passages' in widget
          ? widget.passages.map(p => p.version)
          : widget.kind === 'concordance'
            ? [widget.version || 'LSG']
            : widget.kind === 'book_overview'
              ? [widget.version]
              : []
      ),
    ].filter((version): version is string => Boolean(version))
  )
  return versions.size === 1 ? [...versions][0] : undefined
}
