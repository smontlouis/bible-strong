import { createContext, useContext, ReactNode } from 'react'
import type { ResourceFailurePresentation } from '~features/resources/resourceFailure'

export interface BibleDOMTranslations {
  // Error messages for parallel versions
  parallelVersionNotFound: string
  parallelChapterNotFound: string
  parallelLoadError: string
  exitFocus: string
  // Parallel column titles: their Strong and interlinear buttons
  chooseStrongDisplay: string
  originalTextOptions: string
  // Error/download state
  resourceFailureDetails: Record<ResourceFailurePresentation['detailKey'], string>
  goToDownloads: string
  downloadVersion: string
  repairOfflineCopy: string
  connectionRequired: string
  downloading: string
  inserting: string
  resetDatabase: string
  retry: string
  openCanonicalBibleNote: string
  pericopeIndex: string
  passageMediaTitle: string
  passageMediaClose: string
  passageMediaOpenInYoutube: string
  passageMediaBookName: string
  passageMediaChapter: number
  passageMediaSections: {
    introduction: string
    passages: string
    chapterResources: string
  }
  /** Reading mode: the chapter's pages left after those on screen (`%n` stands for their number). */
  bookPagesLeft: { none: string; one: string; other: string }
  /** Reading mode: the name of the slider that goes to a page of the chapter. */
  bookPosition: string
  /** The language of each version's text (its `lang`), by version; a version left out keeps the page's. */
  textLanguages: Record<string, string>
  // Opening of the chapter, above the text
  chapterOpening: {
    bookName: string
    chapter: string
    psalm: string
    /** The book's title in a Hebrew, Greek or Latin version's own language. */
    originalTitle: { title: string; lang: string; dir: 'rtl' | 'ltr' } | null
    /** Strobi's introduction of the chapter, when the reader sees the assistant. */
    introduction?: string
    /** Its accessible name, which says it is Strobi's. */
    introductionLabel?: string
  }
}

const TranslationsContext = createContext<BibleDOMTranslations | null>(null)

export const TranslationsProvider = ({
  children,
  translations,
}: {
  children: ReactNode
  translations: BibleDOMTranslations
}) => <TranslationsContext.Provider value={translations}>{children}</TranslationsContext.Provider>

export const useTranslations = () => {
  const context = useContext(TranslationsContext)
  if (!context) {
    throw new Error('useTranslations must be used within TranslationsProvider')
  }
  return context
}
