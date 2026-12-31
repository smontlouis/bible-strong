import type { StrongLexiconEntry } from '~features/resources/strongLexiconAccess'
import { createStudyEntityEmbedPayload } from '~features/studies/studyEntityEmbeds'
import type { StudyQuoteSource } from '~features/studies/studyQuotes'
import { createStrongEndpoint } from '~features/studyRelations/endpoints'
import { formatStrongDisplayCode } from '~helpers/strongIdentities'

export const createStrongEntryEndpoint = (entry: StrongLexiconEntry) =>
  createStrongEndpoint({
    language: entry.language,
    code: entry.stepCode,
    labelFallback: entry.gloss,
    originalWord: entry.original,
  })

/** The word as a card of a Study. */
export const createStrongStudyPayload = (entry: StrongLexiconEntry) =>
  createStudyEntityEmbedPayload({
    endpoint: createStrongEntryEndpoint(entry),
    title: entry.gloss,
    subtitle: entry.transliteration,
    chip: entry.stepCode,
    description: entry.original,
  })

/** What a Study keeps of words quoted from its definitions. */
export const getStrongQuoteSource = (entry: StrongLexiconEntry): StudyQuoteSource => ({
  label: `${entry.transliteration || entry.gloss} (${formatStrongDisplayCode(entry.stepCode)})`,
  origin: { type: 'entity', endpoint: createStrongEntryEndpoint(entry) },
})
