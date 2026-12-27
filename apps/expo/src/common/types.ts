import { logTypes } from '~helpers/changelog'

export type Status = 'Idle' | 'Pending' | 'Resolved' | 'Rejected'

export interface User {
  id: string
  displayName: string
  photoUrl: string
}

/**
 * How a plan the reader built was generated (`features/plans/customPlan`): the same recipe and
 * generator version always give the same days.
 */
export interface CustomPlanRecipe {
  generator: number
  title: string
  lang: 'fr' | 'en'
  /** The chosen books, in the order of the reader's Bible; with `passages`, those it reads. */
  books: number[]
  order: 'canonical' | 'chronological'
  /** Length: as many words each day; chapters: as many chapters; sections: cut at pericopes. */
  split: 'length' | 'chapters' | 'sections'
  /** Reading days. */
  days: number
  /** The Old and the New Testament side by side, a passage of each every day. */
  parallel?: boolean
  /**
   * The reader's own passages, in their order, read instead of `books` in `order`:
   * "19.2-4,43.3:1-21" (`customPlan/passages.ts`). Since generator 2.
   */
  passages?: string
  /** `passages` holds the days themselves, separated by ";"; else it is spread over `days`. */
  ownDays?: boolean
  dailyPsalm?: boolean
  dailyProverb?: boolean
  /** The Bible the plan is read in; without it, the reader's default Bible. */
  version?: string
  /**
   * The reading speed chosen in the wizard, for the minutes the plan's details show; without it,
   * medium. The generator does not read it: the days stay the same.
   */
  speed?: 'slow' | 'medium' | 'fast'
}

export interface Plan {
  id: string
  /** Stable editorial classification; localized legacy type labels remain readable. */
  kind?: 'reading-plan' | 'daily-meditation'
  lastUpdate?: number
  downloads?: number
  /** Number of ordered reading days, available before downloading sections. */
  duration?: number
  title: string
  subTitle?: string
  image?: string
  description?: string
  /** Full publisher credit, displayed in the plan details. */
  attribution?: { text: string; url: string }
  /** A plan the reader built: the recipe it was generated from (`features/plans/customPlan`). */
  custom?: CustomPlanRecipe
  /**
   * The generator of the app that built `sections` from the recipe; absent before generator 2.
   * Below the recipe's, that app did not know the recipe whole: the plan is built again.
   */
  builtWith?: number
  sections: Section[]
  author: User
  type:
    | 'reading-plan'
    | 'yearly'
    | 'meditation'
    | 'Plan annuel'
    | 'Yearly Plan'
    | 'Livre de méditation'
    | 'Meditation Book'
  lang: 'fr' | 'en'
}

export interface OngoingPlan {
  id: string
  status: PlanStatus
  readingSlices: { [id: string]: PlanStatus }
  /** Elements read in days that are not completed yet. A completed day counts as fully read. */
  entitySlices?: { [readingSliceId: string]: string[] }
  /** Civil date chosen by the reader; absent for legacy progress until explicitly scheduled. */
  startDate?: string
  /** Device-local reminder time, HH:mm. Absence means disabled. */
  reminderTime?: string
  /**
   * Days of the week the plan is read on (0 Sunday to 6 Saturday): day n of the plan falls on
   * the n-th of them from the start date. Absent: every day.
   */
  readingWeekdays?: number[]
  /** A plan the reader built: its recipe, synced so that another device rebuilds the plan. */
  custom?: CustomPlanRecipe
}

type WithOptional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>

export interface OnlinePlan extends WithOptional<Plan, 'sections'> {
  featured?: boolean
}

export type PlanStatus = 'Idle' | 'Next' | 'Progress' | 'Completed'

export interface ComputedPlanItem extends Omit<Plan, 'sections'> {
  status: PlanStatus
  progress: number
}
export interface ComputedPlan extends Omit<Plan, 'sections'> {
  status: PlanStatus
  progress: number
  sections: ComputedSection[]
}

export interface Section {
  id: string
  title: string
  subTitle: string
  description?: string
  image?: string
  readingSlices: ReadingSlice[]
}

export interface ComputedSection extends Omit<Section, 'readingSlices'> {
  progress: number
  data: ComputedReadingSlice[]
}

export type SliceType = 'Text' | 'Image' | 'Verse' | 'Chapter' | 'Video'

export interface ReadingSlice {
  id: string
  /** Editorial month/day; null denotes an explicitly undated complementary reading. */
  calendarDate?: string | null
  title?: string
  slices: EntitySlice[]
}

export interface ComputedReadingSlice extends ReadingSlice {
  status?: PlanStatus
}

export type EntitySlice =
  | TitleSlice
  | TextSlice
  | VerseSlice
  | ChapterSlice
  | VideoSlice
  | ImageSlice

export interface TitleSlice {
  id: string
  type: 'Title'
  title: string
}
export interface TextSlice {
  id: string
  type: 'Text'
  title?: string
  description: string
  subType?: string
}

export interface ImageSlice {
  id: string
  alt?: string
  src: string
  type: 'Image'
}

export interface VerseSlice {
  id?: string
  type?: 'Verse'
  verses: string
  subType?: string
}

export interface ChapterSlice {
  id: string
  type: 'Chapter'
  chapters: string
  subType?: string
}

export interface VideoSlice {
  id: string
  type: 'Video'
  title: string
  description?: string
  url: string
  /** Alternate browser-compatible source for publisher-hosted videos. */
  webUrl?: string
  poster?: string
}

export interface OngoingReadingSlice {
  id: string
  status: PlanStatus
}

export type SubscriptionType = 'premium' | 'lifetime' | null

export interface Verse {
  Livre: string | number
  Chapitre: string | number
  Verset: string | number
  Texte: string
  TextRevision?: string
  Layout?: {
    offset: number
    order: number
    type: 'open' | 'close' | 'self'
    tag: string
    attributes?: Record<string, string>
  }[]
  StartTags?: {
    tag: string
    attributes?: Record<string, string>
  }[]
  Notes?: import('~helpers/canonicalBibleNotes').CanonicalBibleNote[]
  Headings?: import('~helpers/canonicalBibleHeadings').CanonicalBibleHeading[]
  StrongSpans?: {
    ordinal: number
    startOffset: number
    length: number
    identities: {
      kind: 'strong' | 'estrong' | 'dstrong' | 'ustrong'
      code: string
    }[]
    morphologies?: import('~helpers/strongSelection').StrongSelectionMorphology[]
    /** Strong transliteration mode: the original word of the span in Latin letters. */
    transliteration?: string
  }[]
  ReverseInterlinearSpans?: import('~helpers/reverseInterlinearBible').ReverseInterlinearSpan[]
  InterlinearTokens?: import('~helpers/interlinearBibleSidecar').InterlinearToken[]
}

export interface Pericope {
  [book: string]: {
    [chapter: string]: {
      [verse: string]: {
        [key: string]: string
      }
    }
  }
}

export interface Tag {
  id: string
  name: string
  highlights?: {
    [verse: string]: true
  }
  date?: number
  notes?: {
    [verse: string]: true
  }
  links?: {
    [verse: string]: true
  }
  studies?: {
    [id: string]: true
  }
  strongsHebreu?: {
    [id: string]: true
  }
  strongsGrec?: {
    [id: string]: true
  }
  words?: {
    [id: string]: true
  }
  naves?: {
    [id: string]: true
  }
  wordAnnotations?: {
    [id: string]: true
  }
}

export interface TagsObj {
  [id: string]: Tag
}

export interface VerseRefContent {
  title: string
  version: string
  content: string
  all: string
}

export type LogType = keyof typeof logTypes

export interface ChangelogItem {
  date: string
  description: string
  description_en: string
  title: string
  title_en: string
  type: LogType
}

export type PreferredColorScheme = 'light' | 'dark' | 'auto'
export type PreferredLightTheme = 'default' | 'sepia' | 'nature' | 'sunset'
export type PreferredDarkTheme = 'dark' | 'black' | 'night' | 'mauve'
export type CurrentTheme = PreferredLightTheme | PreferredDarkTheme

export type StrongReference = {
  Hebreu: string
  Grec: string
  Mot: string
  Code: string
  Phonetique: string
  Definition: string
  Type: string
  LSG: string
  Origine: string
  date: string
  book: string
  error?: string
}

export type StudyNavigateBibleType = 'verse' | 'verse-block' | 'strong' | 'strong-block'

export type VerseIds = {
  [verse: string]: true
}

export type BibleResource =
  | 'strong'
  | 'commentary'
  | 'dictionary'
  | 'nave'
  | 'reference'
  | 'compare'

export type RemoteConfigValue = 'enable_tts_public'

export type SelectedCode = {
  reference: string
  book: number
}

export interface HighlightFilters {
  colorId?: string // 'color1', 'color2', 'custom-xxx', ou undefined (tous)
  tagId?: string // ID du tag, ou undefined (tous)
  typeFilter?: 'all' | 'annotations' | string // 'all', 'annotations', ou VersionCode
  testament?: 'all' | 'old' | 'new'
  book?: number
  sort?: 'newest' | 'oldest' | 'bible'
}
export interface Bookmark {
  id: string
  name: string
  color: string
  book: number
  chapter: number
  verse?: number // undefined pour les bookmarks de chapitre
  date: number
  /** Creation time; older synced bookmarks fall back to date. */
  createdAt?: number
  version?: string
}

export interface BookmarksObj {
  [id: string]: Bookmark
}
