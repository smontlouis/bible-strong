import type { ResourceLanguage } from '~helpers/databaseTypes'
import type { InterlinearToken } from '~helpers/interlinearBibleSidecar'
import type { StrongBibleVerseCountByBook } from './strongBibleResourceAccess'

/** `book` absent: every book. `cursor`: the last verse of the page before, `bhg:<verse id>`. */
export type InterlinearConcordanceOptions = { book?: number; limit?: number; cursor?: string }

export type InterlinearConcordancePage = {
  occurrences: {
    Livre: number
    Chapitre: number
    Verset: number
    /** The text the offsets of the tokens were computed on. Absent: it could not be read. */
    Texte?: string
    tokens: InterlinearToken[]
  }[]
  nextCursor?: string
}

/** The verses of BHG a word is read in, whether an Offline copy or the Resource API gives them. */
export interface InterlinearConcordanceSource {
  loadConcordanceCounts: (
    locale: ResourceLanguage,
    reference: string
  ) => Promise<StrongBibleVerseCountByBook[]>
  loadConcordancePage: (
    locale: ResourceLanguage,
    reference: string,
    options?: InterlinearConcordanceOptions
  ) => Promise<InterlinearConcordancePage>
}

export const localInterlinearConcordance: InterlinearConcordanceSource = {
  async loadConcordanceCounts(locale, reference) {
    const { loadInterlinearStrongVerseCountsByBook } =
      await import('~helpers/interlinearBibleSidecar')
    return loadInterlinearStrongVerseCountsByBook(locale, reference)
  },
  async loadConcordancePage(locale, reference, options) {
    const [{ getMultipleVerses }, { loadInterlinearStrongOccurrencePage }] = await Promise.all([
      import('~helpers/biblesDb'),
      import('~helpers/interlinearBibleSidecar'),
    ])
    const page = await loadInterlinearStrongOccurrencePage(locale, reference, options)
    const texts = await getMultipleVerses(
      'BHG',
      page.occurrences.map(({ Livre, Chapitre, Verset }) => `${Livre}-${Chapitre}-${Verset}`)
    )
    return {
      ...page,
      occurrences: page.occurrences.map(occurrence => ({
        ...occurrence,
        Texte: texts[`${occurrence.Livre}-${occurrence.Chapitre}-${occurrence.Verset}`],
      })),
    }
  },
}
