import { buildResourceHead } from '../resources/resourceHead'
import type { ResourceLanguage } from '../resources/publicSite'
import { STROBI_PATHS, strobiMessages } from './strobiMessages'

/** The head of the Strobi page in a language. */
export const strobiPageHead = (language: ResourceLanguage) => {
  const t = strobiMessages(language)
  return buildResourceHead({
    title: t.meta.title,
    description: t.meta.description,
    path: STROBI_PATHS[language],
    language,
    alternates: STROBI_PATHS,
    ogType: 'website',
    shareCard: { kind: 'default', language },
  })
}
