import { PrimitiveAtom } from 'jotai/vanilla'
import { EdgeInsets } from 'react-native-safe-area-context'
import { BibleContextDisplayMode, BibleTab, SelectedVerses, VersionCode } from 'src/state/tabs'
import { Book } from '~assets/bible_versions/books-desc'
import type { HistoryFilter } from '~features/history/historyModel'
import {
  ComputedPlanItem,
  ComputedReadingSlice,
  StrongReference,
  StudyNavigateBibleType,
} from '~common/types'
import { Theme } from '~themes/index'
import type { StrongBibleVersionId } from '~helpers/strongBiblePublications'
import type { ResourceLanguage } from '~helpers/databaseTypes'

interface Verse {
  Livre: string
  Chapitre: string
  Verset: number
}

type AppSwitcherScreenProps = {
  openMenu?: () => void
  openHome?: () => void
}

type MoreScreenProps = {
  closeMenu: () => void
}

type HomeScreenProps = {
  closeHome: () => void
}

type VersionSelectorProps = {
  parallelVersionIndex?: number
  bibleAtom: PrimitiveAtom<BibleTab>
}

type BibleVerseDetailScreenProps = {
  book: number
  chapter: number
  verse: Verse
  isSelectionMode: boolean
  theme: Theme
  insets: EdgeInsets
}

type BibleVerseNotesScreenProps = undefined

type NoteScreenProps = {
  noteId?: string
  verseKeys?: string
}

type BibleVerseLinksScreenProps = {
  verse?: string
  withBack?: boolean
}

type StrongRouteParams =
  | {
      book: number
      reference: string
    }
  | {
      book: number
      strongReference: StrongReference
    }

type DictionnaireVerseDetailScreenProps = {
  verse: Verse
}

type ConcordanceByBookScreenProps = {
  strongReference: StrongReference
  book: number
  strongBibleVersionId?: StrongBibleVersionId
}

type BibleScreenProps = {
  focusVerses?: number[]
  contextDisplayMode?: BibleContextDisplayMode
  isSelectionMode?: StudyNavigateBibleType
  isReadOnly?: boolean
  hasBackButton?: boolean
  book?: Book | number
  chapter?: number
  verse?: number
  version?: VersionCode
  strongMode?: 'visible' | 'hidden'
  annotationId?: string
  /** The Book introduction, before chapter 1 (ADR-0121). */
  bookIntro?: boolean
}

type CompareVersesScreenProps = {
  selectedVerses: SelectedVerses
}

type StudiesScreenProps = {
  studyId?: string
}

type LexiqueScreenProps = { lexicalLanguage?: 'hebrew' | 'greek' } | undefined

export type EditStudyScreenProps = {
  studyId: string
}

type DictionaryDetailScreenProps = {
  word: string
  entryId?: number | string
  correspondenceId?: string
  work?: string
  resourceId?: string
  dictionaryTitle?: string
  language?: ResourceLanguage
}

type TagScreenProps = {
  tagId: string
}

type DictionaryScreenProps = undefined

type NaveScreenProps = undefined

type NaveDetailScreenProps = {
  name_lower: string
  name: string
}

type PlanScreenProps = {
  planId: string
  plan?: ComputedPlanItem
}

type PlanSliceScreenProps = {
  readingSlice: ComputedReadingSlice & { planId: string; planLanguage?: 'fr' | 'en' }
}

type TimelineScreenProps = {
  goTo: number
}

type EventScreenProps = {
  slug: string
  language?: 'fr' | 'en'
}

type MeditationScreenProps = {
  collectionId: string
  readingId?: string
  date?: string
}

type ConcordanceScreenProps = {
  strongReference: StrongReference
  book: number
  strongBibleVersionId?: StrongBibleVersionId
}

type CommentariesScreenProps = {
  verse: string
}

type CommentaryChapterScreenProps = {
  projectionId: string
  book: number | string
  chapter: number | string
  focusVerse?: number | string
}

type CommentaryEntryScreenProps = {
  projectionId: string
  book: number | string
  chapter: number | string
  sectionId: string
  focusVerse?: number | string
}

export type MainStackProps = {
  AppSwitcher?: AppSwitcherScreenProps
  More: MoreScreenProps
  Home: HomeScreenProps
  Profile: undefined
  VersionSelector: VersionSelectorProps
  BibleVerseDetail: BibleVerseDetailScreenProps
  BibleVerseNotes: BibleVerseNotesScreenProps
  Note: NoteScreenProps
  BibleVerseLinks: BibleVerseLinksScreenProps
  Highlights: undefined
  Strong: StrongRouteParams
  DictionnaireVerseDetail: DictionnaireVerseDetailScreenProps
  ConcordanceByBook: ConcordanceByBookScreenProps
  BibleView: BibleScreenProps
  BibleCompareVerses: CompareVersesScreenProps
  Studies: StudiesScreenProps
  Lexique: LexiqueScreenProps
  EditStudy: EditStudyScreenProps
  DictionnaryDetail: DictionaryDetailScreenProps
  Login: undefined
  Support: undefined
  Premium: { from?: string; door?: string } | undefined
  Strobi: { from?: string } | undefined
  ImportExport: undefined
  Backup: undefined
  AutomaticBackups: undefined
  Pericope: undefined
  History: { filter?: HistoryFilter } | undefined
  Tags: undefined
  Bookmarks: undefined
  Tag: TagScreenProps
  Downloads: undefined
  Search: undefined
  LocalSearch: undefined
  Register: undefined
  ForgotPassword: undefined
  Dictionnaire: DictionaryScreenProps
  FAQ: undefined
  Guide: undefined
  News: undefined
  Manifesto: undefined
  Nave: NaveScreenProps
  NaveDetail: NaveDetailScreenProps
  ToggleCompareVerses: undefined
  Plan: PlanScreenProps
  Plans: undefined
  PlanSlice: PlanSliceScreenProps
  Timeline: TimelineScreenProps
  TimelineHome: undefined
  Event: EventScreenProps
  Meditation: MeditationScreenProps
  Concordance: ConcordanceScreenProps
  Commentaries: CommentariesScreenProps
  CommentaryLibrary: undefined
  CommentaryChapter: CommentaryChapterScreenProps
  CommentaryEntry: CommentaryEntryScreenProps
  BibleShareOptions: undefined
  ResourceLanguage: undefined
  BibleDefaults: undefined
  Theme: undefined
  KeyboardShortcuts: undefined
  FeatureGuides: undefined
  WordAnnotations: undefined
  EntityRelations: { endpoint: string }
}
