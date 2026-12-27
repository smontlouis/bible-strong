import { normalizeInlineCommentaries } from '~features/commentaries/inlineCommentarySelection'
import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import type { JSONValue } from 'expo/build/dom/dom.types'
import { getDefaultStore } from 'jotai/vanilla'
import { Appearance } from 'react-native'

import {
  BookmarksObj,
  ChangelogItem,
  CurrentTheme,
  OngoingPlan,
  PreferredColorScheme,
  PreferredDarkTheme,
  PreferredLightTheme,
  Tag,
  TagsObj,
} from '~common/types'
import type { FireAuthProfile } from '~helpers/FireAuth'
import { getNoteTitle } from '~helpers/getNoteTitle'
import { getDefaultBibleVersion } from '~helpers/languageUtils'
import type { StrongBibleVersionId } from '~helpers/strongBiblePublications'
import {
  normalizeCommentarySelection,
  type CommentarySelectionState,
} from '~features/commentaries/commentarySelection'
import { getLanguage } from '~i18n'
import { TabGroup, tabGroupsAtom } from '~state/tabs'
import { migrateLegacyPersistedValue } from '../../migrations/legacyPersistedReferences'
import {
  getThemePalette,
  pickStoredThemeColors,
  type StoredThemeColors,
} from '~themes/themePalette'
import { COMPARE_SELECTION_VERSION, normalizeCompareSelection } from '../compareSelectionMigration'

// Import action creators from sub-modules
import { addBookmarkAction, moveBookmark, removeBookmark, updateBookmark } from './user/bookmarks'
import { addCustomColor, deleteCustomColor, updateCustomColor } from './user/customColors'
import { addHighlightAction, changeHighlightColor, removeHighlight } from './user/highlights'
import { addLinkAction, deleteLink, updateLink } from './user/links'
import { addNoteAction, deleteNote } from './user/notes'
import {
  addStudyRelationAction,
  attachNoteToVerseAction,
  deleteStudyRelation,
  RelationIndexObj,
  RelationPairsObj,
  RelationsObj,
  updateStudyRelation,
} from './user/studyRelations'
import {
  createNoteEndpoint,
  createSystemRelation,
  createVerseEndpoint,
  getSystemRelationId,
  dedupeRelationsByDuplicateKey,
  hasDuplicateRelation,
  mergeRelationsWithSystemBackfill,
  normalizeRelation,
  rebuildRelationIndexes,
  rebuildRelationPairs,
  type RelationEndpoint,
} from '~features/studyRelations/domain'
import {
  addExternalLinkSystemRelations,
  groupVerseKeysByChapter,
  refreshExternalLinkSystemRelations,
  removeExternalLinkSystemRelations,
} from '~features/studyRelations/systemRelationLifecycle'
import {
  addWordAnnotationAction,
  changeWordAnnotationColorAction,
  changeWordAnnotationTypeAction,
  realignWordAnnotationsAction,
  removeWordAnnotationAction,
  removeWordAnnotationsInRangeAction,
  updateWordAnnotationAction,
  WordAnnotationsObj,
} from './user/wordAnnotations'
import {
  findOverlappingWordAnnotationIds,
  getSelectionRangeFromAnnotation,
  normalizeWordSelectionRange,
} from './user/wordAnnotationRanges'
import {
  changeColor,
  decreaseSettingsFontSizeScale,
  increaseSettingsFontSizeScale,
  setDefaultBibleVersion,
  setDefaultStrongBibleVersion,
  setDefaultColorName,
  setDefaultColorType,
  setSettingsAlignContent,
  setSettingsCommentaires,
  setSettingsInlineCommentaries,
  setSettingsInlineCommentariesEnabled,
  setSettingsCommentarySelection,
  reorderSettingsCommentarySelection,
  setSettingsContextualInformationDisplay,
  setSettingsLineHeight,
  setSettingsLinksDisplay,
  setSettingsNotesDisplay,
  setSettingsPreferredColorScheme,
  setSettingsPreferredDarkTheme,
  setSettingsPreferredLightTheme,
  setSettingsPress,
  setSettingsRedWordsDisplay,
  setSettingsCardCollection,
  setReadingModeSettings,
  setSettingsBookIntroductions,
  setSettingsFooterAudio,
  setFavoriteBibleVersions,
  setExpandedBibleVersionSections,
  setHiddenBibleVersionSections,
  setSettingsRelationsDisplay,
  setSettingsTagsDisplay,
  setSettingsTextDisplay,
  toggleSettingsShareLineBreaks,
  toggleSettingsShareQuotes,
  toggleSettingsShareVerseNumbers,
} from './user/settings'
import { addStudies, deleteStudy, publishStudyAction, updateStudy } from './user/studies'
import { addTag, removeTag, toggleTagEntity, updateTag } from './user/tags'
import {
  removeEntityFromTagAssignments,
  removeTagAssignments,
  renameTagAssignment,
  toggleTagAssignment,
} from './user/tagAssignments'
import { getDatabaseUpdate, getVersionUpdate, setVersionUpdated } from './user/versionUpdate'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const deepmerge = require('@fastify/deepmerge')()

type CleanedFirestoreData =
  | string
  | number
  | boolean
  | null
  | CleanedFirestoreData[]
  | { [key: string]: CleanedFirestoreData }
type SubcollectionUpdateChanges = {
  added: Record<string, unknown>
  modified: Record<string, unknown>
  removed: string[]
}
export type UserDataSyncCollection =
  | 'bookmarks'
  | 'highlights'
  | 'notes'
  | 'links'
  | 'relations'
  | 'tags'
  | 'wordAnnotations'
  | 'studies'

type UserDataSyncState = {
  isLoading: boolean
  loaded: Record<UserDataSyncCollection, boolean>
  startedAt?: number
  completedAt?: number
}

const isObjectRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const getInitialUserDataSyncState = (): UserDataSyncState => ({
  isLoading: false,
  loaded: {
    bookmarks: false,
    highlights: false,
    notes: false,
    links: false,
    relations: false,
    tags: false,
    wordAnnotations: false,
    studies: false,
  },
})

const markSyncCollectionLoaded = (sync: UserDataSyncState, collection: UserDataSyncCollection) => {
  sync.loaded[collection] = true

  if (Object.values(sync.loaded).every(Boolean)) {
    sync.isLoading = false
    sync.completedAt = Date.now()
  }
}

const ensureUserDataSyncState = (state: UserState): UserDataSyncState => {
  if (!state.sync) {
    state.sync = getInitialUserDataSyncState()
  }
  return state.sync
}

// Re-export everything from sub-modules for backward compatibility
export * from './user/bookmarks'
export * from './user/customColors'
export * from './user/highlights'
export * from './user/links'
export * from './user/notes'
export * from './user/settings'
export * from './user/studyRelations'
export * from './user/studies'
export * from './user/tags'
export * from './user/versionUpdate'
export * from './user/wordAnnotations'

// Re-export types
export type { Tag }

/**
 * Nettoie les données corrompues de Firestore
 * Supprime les objets {_type: 'delete'} qui n'auraient pas dû être stockés
 */
const cleanCorruptedFirestoreData = (obj: unknown): CleanedFirestoreData | undefined => {
  if (obj === null || obj === undefined) return obj
  if (typeof obj === 'string' || typeof obj === 'number' || typeof obj === 'boolean') return obj
  if (typeof obj !== 'object') return undefined

  // Detect corrupted Firestore sentinel that was serialized
  if (isObjectRecord(obj) && obj._type === 'delete') {
    return undefined
  }

  if (Array.isArray(obj)) {
    return obj
      .map(cleanCorruptedFirestoreData)
      .filter((value): value is CleanedFirestoreData => value !== undefined)
  }

  const result: { [key: string]: CleanedFirestoreData } = {}
  for (const key of Object.keys(obj)) {
    const cleanedValue = cleanCorruptedFirestoreData((obj as Record<string, unknown>)[key])
    if (cleanedValue !== undefined) {
      result[key] = cleanedValue
    }
  }
  return result
}

// Helper function to remove entity from tags
const removeEntityInTags = (
  draft: UserState,
  entity: 'notes' | 'links' | 'highlights' | 'studies' | 'wordAnnotations',
  key: string
) => {
  removeEntityFromTagAssignments(draft.bible, entity, key)
}

const applySubcollectionChanges = <T extends Record<string, unknown>>(
  currentData: T,
  remoteData: Record<string, unknown>,
  isInitialLoad: boolean,
  changes?: SubcollectionUpdateChanges
): T => {
  if (isInitialLoad || !changes) return remoteData as T

  const nextData = { ...currentData } as Record<string, unknown>
  for (const id of changes.removed) {
    delete nextData[id]
  }
  Object.assign(nextData, changes.added, changes.modified)

  return nextData as T
}

const syncRelationProjections = (draft: UserState) => {
  draft.bible.relations = draft.bible.relations || {}
  draft.bible.relations = dedupeRelationsByDuplicateKey(draft.bible.relations)
  draft.bible.relationIndex = rebuildRelationIndexes(draft.bible.relations)
  draft.bible.relationPairs = rebuildRelationPairs(draft.bible.relations)
}

const backfillSystemRelations = (draft: UserState) => {
  draft.bible.relations = mergeRelationsWithSystemBackfill({
    relations: draft.bible.relations,
    notes: draft.bible.notes,
    links: draft.bible.links,
    wordAnnotations: draft.bible.wordAnnotations,
    preserveExistingSystemRelations: true,
  })
  syncRelationProjections(draft)
}

const normalizeImportedRelations = (
  bible: Partial<UserState['bible']>,
  fallbackRelations: RelationsObj = {}
): RelationsObj => {
  const existingRelations = bible.relations ?? fallbackRelations
  const normalizedRelations = Object.values(existingRelations).reduce((result, relation) => {
    try {
      const normalized = normalizeRelation(relation)
      result[normalized.id] = normalized
    } catch (error) {
      console.warn('[ImportData] Skipping invalid relation during import', {
        relationId: relation?.id,
        error,
      })
    }
    return result
  }, {} as RelationsObj)

  return dedupeRelationsByDuplicateKey(
    mergeRelationsWithSystemBackfill({
      relations: normalizedRelations,
      notes: bible.notes,
      links: bible.links,
      wordAnnotations: bible.wordAnnotations,
    })
  )
}

const getLegacyVerseKeysFromEntityId = (entityId: string): string[] =>
  entityId.split('/').filter(key => {
    const [book, chapter, verse] = key.split('-').map(Number)
    return Boolean(book && chapter && verse)
  })

const getSelectedVerseKeysFromAction = (
  action: { meta?: { selectedVerseKeys?: string[] } },
  fallbackEntityId: string
): string[] => {
  const selectedVerseKeys = action.meta?.selectedVerseKeys?.filter(Boolean)
  if (selectedVerseKeys?.length) return selectedVerseKeys
  return getLegacyVerseKeysFromEntityId(fallbackEntityId)
}

const removeSystemRelationsForEndpoint = (draft: UserState, endpointKey: string) => {
  draft.bible.relations = draft.bible.relations || {}
  for (const [relationId, relation] of Object.entries(draft.bible.relations)) {
    if (relation.kind === 'system' && relation.endpointKeys.includes(endpointKey)) {
      delete draft.bible.relations[relationId]
    }
  }
}

const removeWordAnnotationWithLinkedNote = (draft: UserState, annotationId: string) => {
  const annotation = draft.bible.wordAnnotations[annotationId]
  const noteIds = [annotation?.noteId, `annotation:${annotationId}`].filter(Boolean) as string[]

  noteIds.forEach(noteId => {
    if (draft.bible.notes[noteId]) {
      delete draft.bible.notes[noteId]
      removeEntityInTags(draft, 'notes', noteId)
      removeSystemRelationsForEndpoint(draft, `note:${noteId}`)
    }
  })

  delete draft.bible.wordAnnotations[annotationId]
  removeEntityInTags(draft, 'wordAnnotations', annotationId)
}

const upsertSystemRelation = (
  draft: UserState,
  relation: ReturnType<typeof createSystemRelation>
) => {
  draft.bible.relations = draft.bible.relations || {}
  draft.bible.relations[relation.id] = relation
}

const attachNoteToVerse = (
  draft: UserState,
  noteEndpoint: Extract<RelationEndpoint, { type: 'note' }>,
  verseEndpoint: Extract<RelationEndpoint, { type: 'verse' }>
) => {
  const note = draft.bible.notes[noteEndpoint.noteId]
  if (!note) return

  const normalizedVerseEndpoint = createVerseEndpoint(
    verseEndpoint.verseKeys,
    verseEndpoint.verseKeys.join('/'),
    verseEndpoint.version || note.version
  )
  const relationId = getSystemRelationId('annotates', noteEndpoint.noteId, normalizedVerseEndpoint)
  const existingRelation = draft.bible.relations?.[relationId]

  upsertSystemRelation(
    draft,
    createSystemRelation({
      id: relationId,
      type: 'annotates',
      endpoints: [
        createNoteEndpoint(noteEndpoint.noteId, getNoteTitle(note, '')),
        normalizedVerseEndpoint,
      ],
      createdAt: existingRelation?.createdAt || note.date,
      updatedAt: Date.now(),
    })
  )
}

export interface Study {
  id: string
  title: string
  created_at: number
  modified_at: number
  content: {
    ops: JSONValue[]
    [key: string]: JSONValue | undefined
  } | null
  published?: boolean
  user: {
    displayName: string
    id: string
    photoUrl: string
  }
  tags?: { [x: string]: Tag }
}

export interface StudiesObj {
  [x: string]: Study
}

export interface Note {
  id?: string
  title: string
  description: string
  date: number
  tags?: { [x: string]: Tag }
  /** Bible used for the attached passage. Optional for legacy synced data. */
  version?: string
}

export interface NotesObj {
  [x: string]: Note
}

export type HighlightType = 'background' | 'textColor' | 'underline'

export type Highlight = {
  color: string
  tags?: TagsObj
  date: number
  /** Bible used when the highlight was created. Optional for legacy synced data. */
  version?: string
}

export interface HighlightsObj {
  [x: string]: Highlight
}

export interface CustomColor {
  id: string
  hex: string
  createdAt: number
  name?: string
  type?: HighlightType
}
export interface OpenGraphData {
  title?: string
  description?: string
  image?: string
  siteName?: string
  type?: string
  fetchedAt: number
}

export type LinkType =
  | 'youtube'
  | 'twitter'
  | 'instagram'
  | 'tiktok'
  | 'vimeo'
  | 'spotify'
  | 'facebook'
  | 'linkedin'
  | 'github'
  | 'website'

export interface Link {
  id?: string
  url: string
  customTitle?: string
  ogData?: OpenGraphData
  linkType: LinkType
  videoId?: string // Pour YouTube, Vimeo, TikTok
  date: number
  tags?: { [x: string]: Tag }
  /** Bible used for the attached passage. Optional for legacy synced data. */
  version?: string
}

export interface LinksObj {
  [verseKey: string]: Link // Clé: "1-1-1" ou "1-1-1/1-1-2"
}

export interface FireStoreUserData {
  id: string
  email: string
  displayName: string
  photoURL: string
  provider: string
  bible: UserState['bible']
  plan: OngoingPlan[]
  /** The collectible cards collected (ADR-0090): card identity → when. */
  cards?: Record<string, number>
  /** The children's stories read to their end: story id → when. */
  kidsStories?: Record<string, number>
}

export interface ImportDataPayload {
  bible: Partial<UserState['bible']>
  studies: StudiesObj
  tabGroups?: TabGroup[]
  plan?: OngoingPlan[]
  cards?: Record<string, number>
}

/** Margins around the text of reading mode's pages. */
export type ReadingModeMargins = 'narrow' | 'normal' | 'wide'

/**
 * Reading mode's own page: its text reads apart from the reader's other settings (the theme stays
 * shared). An absent field reads like the reader outside reading mode.
 */
export type ReadingModeSettings = {
  fontFamily?: string
  fontSizeScale?: number
  lineHeight?: 'normal' | 'small' | 'large'
  alignContent?: 'left' | 'justify'
  /** No longer read: the pages take Books' margins (bookPages.ts). Kept for stored settings. */
  margins?: ReadingModeMargins
  /** Only the text: no Strong codes, notes, pictures, characters or cards. */
  zen?: boolean
  /** In zen, the verse numbers still show. */
  zenVerseNumbers?: boolean
}

export interface UserState {
  id: string
  email: string
  displayName: string
  photoURL: string
  provider: string
  emailVerified: boolean
  createdAt: string | null
  isLoading: boolean
  sync: UserDataSyncState
  notifications: {
    verseOfTheDay: string
    notificationId: string
  }
  changelog: {
    isLoading: boolean
    lastSeen: number
    data: ChangelogItem[]
  }
  needsUpdate: {
    [x: string]: boolean
  }
  fontFamily: string
  bible: {
    changelog: Record<string, boolean>
    bookmarks: BookmarksObj
    highlights: HighlightsObj
    notes: NotesObj
    links: LinksObj
    relations: RelationsObj
    relationIndex: RelationIndexObj
    relationPairs: RelationPairsObj
    studies: StudiesObj
    tags: TagsObj
    strongsHebreu: Record<string, unknown>
    strongsGrec: Record<string, unknown>
    words: Record<string, unknown>
    naves: Record<string, unknown>
    wordAnnotations: WordAnnotationsObj
    settings: {
      /** Absent or null keeps the standalone verse of the day. */
      dailyMeditationId?: string | null
      defaultBibleVersion?: string
      defaultStrongBibleVersionId?: StrongBibleVersionId
      /** « Mes versions » of the version selector; absent until the reader picks one. */
      favoriteBibleVersions?: string[]
      /** Unfolded sections of the version selector; absent means the defaults. */
      expandedBibleVersionSections?: string[]
      /** Languages taken out of the version selector. */
      hiddenBibleVersionSections?: string[]
      alignContent: 'left' | 'justify'
      lineHeight: 'normal' | 'small' | 'large'
      fontSizeScale: number
      textDisplay: 'inline' | 'block'
      preferredColorScheme: PreferredColorScheme
      preferredLightTheme: PreferredLightTheme
      preferredDarkTheme: PreferredDarkTheme
      press: 'shortPress' | 'longPress'
      notesDisplay: 'inline' | 'block'
      linksDisplay: 'inline' | 'block'
      relationsDisplay?: 'inline' | 'block'
      tagsDisplay: 'inline' | 'block'
      commentsDisplay: boolean
      inlineCommentariesEnabled?: boolean
      inlineCommentaries?: string[]
      commentarySelection: CommentarySelectionState
      contextualInformationDisplay?: boolean
      /** The collectible cards (ADR-0090); absent means on. */
      cardCollection?: boolean
      /** The play and music block under the text; absent means on. */
      footerAudio?: boolean
      /** Moving from one book to the next goes through its introduction (ADR-0121); absent means on. */
      bookIntroductions?: boolean
      redWordsDisplay: boolean
      /** Reading mode's own page; absent fields read like the rest of the reader. */
      readingMode?: ReadingModeSettings
      shareVerses: {
        hasVerseNumbers: boolean
        hasInlineVerses: boolean
        hasQuotes: boolean
        /** No longer read: a shared text carries no link. Kept for the settings already saved. */
        hasAppName: boolean
      }
      // Dynamically provided for bible webview in BibleTabScreen
      theme: PreferredLightTheme | PreferredDarkTheme
      // Dynamically provided for bible webview in BibleTabScreen
      fontFamily: string
      /** The default highlight colours repainted per theme; the palettes themselves live in code. */
      colors: StoredThemeColors
      compare: {
        [x: string]: boolean
      }
      compareSelectionVersion?: typeof COMPARE_SELECTION_VERSION
      customHighlightColors: CustomColor[]
      defaultColorNames?: {
        color1?: string
        color2?: string
        color3?: string
        color4?: string
        color5?: string
      }
      defaultColorTypes?: {
        color1?: HighlightType
        color2?: HighlightType
        color3?: HighlightType
        color4?: HighlightType
        color5?: HighlightType
      }
    }
  }
}

const getInitialState = (): UserState => ({
  id: '',
  email: '',
  displayName: '',
  photoURL: '',
  provider: '',
  emailVerified: false,
  createdAt: null,
  isLoading: true,
  sync: getInitialUserDataSyncState(),
  notifications: {
    verseOfTheDay: '',
    notificationId: '',
  },
  changelog: {
    isLoading: true,
    lastSeen: 0,
    data: [],
  },
  needsUpdate: {},
  fontFamily: 'Literata Book',
  bible: {
    changelog: {},
    bookmarks: {},
    highlights: {},
    notes: {},
    links: {},
    relations: {},
    relationIndex: {},
    relationPairs: {},
    studies: {},
    tags: {},
    strongsHebreu: {},
    strongsGrec: {},
    words: {},
    naves: {},
    wordAnnotations: {},
    settings: {
      defaultBibleVersion: getDefaultBibleVersion(getLanguage()),
      alignContent: 'left',
      lineHeight: 'normal',
      fontSizeScale: 0,
      textDisplay: 'inline',
      preferredColorScheme: 'auto',
      preferredLightTheme: 'default',
      preferredDarkTheme: 'dark',
      press: 'longPress',
      notesDisplay: 'inline',
      linksDisplay: 'inline',
      relationsDisplay: 'inline',
      tagsDisplay: 'inline',
      commentsDisplay: false,
      inlineCommentaries: [],
      commentarySelection:
        getLanguage() === 'fr'
          ? ['barnes:fr', 'acbc:fr', 'mhy-fr:fr']
          : ['barnes:en', 'acbc:en', 'mhcc:en'],
      contextualInformationDisplay: true,
      cardCollection: true,
      footerAudio: true,
      redWordsDisplay: true,
      shareVerses: {
        hasVerseNumbers: true,
        hasInlineVerses: true,
        hasQuotes: true,
        hasAppName: true,
      },
      fontFamily: 'Literata Book',
      theme: 'default',
      colors: {},
      compare: {},
      compareSelectionVersion: COMPARE_SELECTION_VERSION,
      customHighlightColors: [],
    },
  },
})

const MAX_CUSTOM_COLORS = 20

const userSlice = createSlice({
  name: 'user',
  initialState: getInitialState(),
  reducers: {
    verifyEmail(state) {
      state.emailVerified = true
    },
    setFontFamily(state, action: PayloadAction<string>) {
      state.fontFamily = action.payload
    },
    saveAllLogsAsSeen(state, action: PayloadAction<ChangelogItem[]>) {
      action.payload.forEach(log => {
        state.bible.changelog[log.date] = true
      })
    },
    onUserLoginSuccess(state, action: PayloadAction<{ profile: FireAuthProfile }>) {
      const { id, email, displayName, photoURL, provider, emailVerified } = action.payload.profile

      state.id = id
      state.email = email
      state.displayName = state.displayName || displayName
      state.photoURL = photoURL
      state.provider = provider
      state.emailVerified = emailVerified
      state.createdAt = action.payload.profile.createdAt || null
      state.isLoading = false
    },
    onUserLogout(state) {
      const initialState = getInitialState()
      return {
        ...initialState,
        bible: {
          ...initialState.bible,
          // Keep changelog
          changelog: state.bible.changelog,
        },
      }
    },
    onUserUpdateProfile(
      state,
      action: PayloadAction<
        Partial<{ displayName: string; photoURL: string; emailVerified: boolean }>
      >
    ) {
      const profile = action.payload
      if (profile) {
        if (profile.displayName !== undefined) state.displayName = profile.displayName
        if (profile.photoURL !== undefined) state.photoURL = profile.photoURL
        if (profile.emailVerified !== undefined) state.emailVerified = profile.emailVerified
      }
    },
    receiveLiveUpdates(state, action: PayloadAction<{ remoteUserData: FireStoreUserData }>) {
      const { id, email, displayName, photoURL, provider, bible } = action.payload.remoteUserData

      state.id = id
      state.email = email
      state.displayName = state.displayName || displayName
      state.photoURL = photoURL
      state.provider = provider

      // Preserve subcollection data (managed separately)
      const currentBookmarks = state.bible.bookmarks
      const currentHighlights = state.bible.highlights
      const currentNotes = state.bible.notes
      const currentLinks = state.bible.links
      const currentRelations = state.bible.relations
      const currentRelationIndex = state.bible.relationIndex
      const currentRelationPairs = state.bible.relationPairs
      const currentTags = state.bible.tags
      const currentStrongsHebreu = state.bible.strongsHebreu
      const currentStrongsGrec = state.bible.strongsGrec
      const currentWords = state.bible.words
      const currentNaves = state.bible.naves
      const currentStudies = state.bible.studies
      const currentChangelog = state.bible.changelog
      const currentWordAnnotations = state.bible.wordAnnotations
      const currentInlineCommentariesEnabled = state.bible.settings.inlineCommentariesEnabled
      const currentInlineCommentaries = state.bible.settings.inlineCommentaries
      const currentCommentarySelection = state.bible.settings.commentarySelection

      // Merge bible (only settings and other non-subcollection data)
      // Clean corrupted data before merging (removes {_type: 'delete'} objects)
      const cleanedBible = cleanCorruptedFirestoreData(bible || {})
      state.bible = deepmerge(getInitialState().bible, cleanedBible)
      state.bible.settings.colors = pickStoredThemeColors(state.bible.settings.colors)
      Object.assign(state.bible.settings, normalizeCompareSelection(bible?.settings))
      state.bible.settings.commentarySelection = normalizeCommentarySelection(
        bible?.settings?.commentarySelection ?? currentCommentarySelection
      )
      state.bible.settings.inlineCommentaries = normalizeInlineCommentaries(
        bible?.settings?.inlineCommentaries ?? currentInlineCommentaries,
        state.bible.settings.commentarySelection
      )

      state.bible.settings.inlineCommentariesEnabled =
        bible?.settings?.inlineCommentariesEnabled ?? currentInlineCommentariesEnabled

      // Restore subcollection data
      state.bible.bookmarks = currentBookmarks
      state.bible.highlights = currentHighlights
      state.bible.notes = currentNotes
      state.bible.links = currentLinks
      state.bible.relations = currentRelations
      state.bible.relationIndex = currentRelationIndex
      state.bible.relationPairs = currentRelationPairs
      state.bible.tags = currentTags
      state.bible.strongsHebreu = currentStrongsHebreu
      state.bible.strongsGrec = currentStrongsGrec
      state.bible.words = currentWords
      state.bible.naves = currentNaves
      state.bible.studies = currentStudies
      state.bible.changelog = currentChangelog
      state.bible.wordAnnotations = currentWordAnnotations
    },
    startUserDataSync(state) {
      state.sync = {
        ...getInitialUserDataSyncState(),
        isLoading: true,
        startedAt: Date.now(),
      }
    },
    finishUserDataSync(state) {
      const sync = ensureUserDataSyncState(state)
      if (!sync.isLoading) {
        return
      }

      Object.keys(sync.loaded).forEach(collection => {
        sync.loaded[collection as UserDataSyncCollection] = true
      })
      sync.isLoading = false
      sync.completedAt = Date.now()
    },
    markUserDataSyncCollectionLoaded(
      state,
      action: PayloadAction<{ collection: UserDataSyncCollection }>
    ) {
      markSyncCollectionLoaded(ensureUserDataSyncState(state), action.payload.collection)
    },
    receiveSubcollectionUpdates(
      state,
      action: PayloadAction<{
        collection:
          | 'bookmarks'
          | 'highlights'
          | 'notes'
          | 'links'
          | 'relations'
          | 'relationIndex'
          | 'relationPairs'
          | 'tags'
          | 'strongsHebreu'
          | 'strongsGrec'
          | 'words'
          | 'naves'
          | 'wordAnnotations'
        data: Record<string, unknown>
        isInitialLoad: boolean
        fromCache?: boolean
        changes?: SubcollectionUpdateChanges
      }>
    ) {
      const { collection, data, isInitialLoad, fromCache = false, changes } = action.payload
      const shouldReplaceCollection = isInitialLoad && !fromCache

      // Update the specific subcollection
      switch (collection) {
        case 'bookmarks':
          state.bible.bookmarks = applySubcollectionChanges(
            state.bible.bookmarks,
            data,
            shouldReplaceCollection,
            changes
          ) as BookmarksObj
          break
        case 'highlights':
          state.bible.highlights = applySubcollectionChanges(
            state.bible.highlights,
            data,
            shouldReplaceCollection,
            changes
          ) as HighlightsObj
          break
        case 'notes':
          state.bible.notes = applySubcollectionChanges(
            state.bible.notes,
            data,
            shouldReplaceCollection,
            changes
          ) as NotesObj
          backfillSystemRelations(state)
          break
        case 'links':
          state.bible.links = applySubcollectionChanges(
            state.bible.links,
            data,
            shouldReplaceCollection,
            changes
          ) as LinksObj
          backfillSystemRelations(state)
          break
        case 'relations':
          state.bible.relations = applySubcollectionChanges(
            state.bible.relations,
            data,
            shouldReplaceCollection,
            changes
          ) as RelationsObj
          backfillSystemRelations(state)
          break
        case 'relationIndex':
          state.bible.relationIndex = rebuildRelationIndexes(state.bible.relations)
          break
        case 'relationPairs':
          state.bible.relationPairs = rebuildRelationPairs(state.bible.relations)
          break
        case 'tags':
          state.bible.tags = applySubcollectionChanges(
            state.bible.tags,
            data,
            shouldReplaceCollection,
            changes
          ) as TagsObj
          break
        case 'strongsHebreu':
          state.bible.strongsHebreu = applySubcollectionChanges(
            state.bible.strongsHebreu as Record<string, unknown>,
            data,
            shouldReplaceCollection,
            changes
          )
          break
        case 'strongsGrec':
          state.bible.strongsGrec = applySubcollectionChanges(
            state.bible.strongsGrec as Record<string, unknown>,
            data,
            shouldReplaceCollection,
            changes
          )
          break
        case 'words':
          state.bible.words = applySubcollectionChanges(
            state.bible.words as Record<string, unknown>,
            data,
            shouldReplaceCollection,
            changes
          )
          break
        case 'naves':
          state.bible.naves = applySubcollectionChanges(
            state.bible.naves as Record<string, unknown>,
            data,
            shouldReplaceCollection,
            changes
          )
          break
        case 'wordAnnotations':
          state.bible.wordAnnotations = applySubcollectionChanges(
            state.bible.wordAnnotations,
            data,
            shouldReplaceCollection,
            changes
          ) as WordAnnotationsObj
          break
      }

      if (
        collection === 'bookmarks' ||
        collection === 'highlights' ||
        collection === 'notes' ||
        collection === 'links' ||
        collection === 'relations' ||
        collection === 'tags' ||
        collection === 'wordAnnotations'
      ) {
        markSyncCollectionLoaded(ensureUserDataSyncState(state), collection)
      }
    },
    importData(state, action: PayloadAction<ImportDataPayload>) {
      const { bible, studies, tabGroups } = migrateLegacyPersistedValue(
        action.payload
      ) as ImportDataPayload
      const currentChangelog = state.bible.changelog

      // Merge bible (clean corrupted data before merging)
      const cleanedBible = cleanCorruptedFirestoreData(bible || {})
      const importedBible = cleanedBible as Partial<UserState['bible']>
      state.bible = deepmerge(getInitialState().bible, cleanedBible)
      state.bible.settings.colors = pickStoredThemeColors(state.bible.settings.colors)
      Object.assign(state.bible.settings, normalizeCompareSelection(importedBible.settings))
      state.bible.relations = normalizeImportedRelations(importedBible, state.bible.relations)
      state.bible.relationIndex = rebuildRelationIndexes(state.bible.relations)
      state.bible.relationPairs = rebuildRelationPairs(state.bible.relations)

      // Restore studies and changelog
      state.bible.studies = studies
      state.bible.changelog = currentChangelog

      // Restaurer les onglets via Jotai
      // Le groupe actif sera automatiquement reset sur groups[0] via activeGroupAtom
      if (tabGroups && tabGroups.length > 0) {
        const store = getDefaultStore()
        store.set(tabGroupsAtom, tabGroups)
      }
    },
    setNotificationVOD(state, action: PayloadAction<string>) {
      state.notifications.verseOfTheDay = action.payload
    },
    setDailyMeditation(state, action: PayloadAction<string | null>) {
      state.bible.settings.dailyMeditationId = action.payload
    },
    setNotificationId(state, action: PayloadAction<string>) {
      state.notifications.notificationId = action.payload
    },
    toggleCompareVersion(state, action: PayloadAction<string>) {
      if (state.bible.settings.compare[action.payload]) {
        delete state.bible.settings.compare[action.payload]
      } else {
        state.bible.settings.compare[action.payload] = true
      }
      state.bible.settings.compareSelectionVersion = COMPARE_SELECTION_VERSION
    },
    resetCompareVersion(state) {
      state.bible.settings.compare = {}
      state.bible.settings.compareSelectionVersion = COMPARE_SELECTION_VERSION
    },
    addChangelog(state, action: PayloadAction<ChangelogItem[]>) {
      state.changelog.isLoading = false
      state.changelog.lastSeen = Date.now()
      state.changelog.data = [...state.changelog.data, ...action.payload]
    },
    getChangelogFail(state) {
      state.changelog.isLoading = false
    },
    appFetchData(state) {
      state.isLoading = true
    },
    appFetchDataFail(state) {
      state.isLoading = false
    },
  },
  extraReducers: builder => {
    // Bookmarks
    builder.addCase(addBookmarkAction, (state, action) => {
      state.bible.bookmarks[action.payload.id] = action.payload
    })
    builder.addCase(removeBookmark, (state, action) => {
      delete state.bible.bookmarks[action.payload]
    })
    builder.addCase(updateBookmark, (state, action) => {
      const { id, ...updates } = action.payload
      if (state.bible.bookmarks[id]) {
        state.bible.bookmarks[id] = {
          ...state.bible.bookmarks[id],
          ...updates,
        }
      }
    })
    builder.addCase(moveBookmark, (state, action) => {
      const { id, book, chapter, verse, version } = action.payload
      if (state.bible.bookmarks[id]) {
        state.bible.bookmarks[id].createdAt ??= state.bible.bookmarks[id].date
        state.bible.bookmarks[id].book = book
        state.bible.bookmarks[id].chapter = chapter
        state.bible.bookmarks[id].verse = verse
        if (version !== undefined) {
          state.bible.bookmarks[id].version = version
        }
        state.bible.bookmarks[id].date = Date.now()
      }
    })

    // Custom Colors
    builder.addCase(addCustomColor, (state, action) => {
      if (state.bible.settings.customHighlightColors.length < MAX_CUSTOM_COLORS) {
        state.bible.settings.customHighlightColors.push(action.payload)
      }
    })
    builder.addCase(updateCustomColor, (state, action) => {
      const { id, hex, name, type } = action.payload
      const colorIndex = state.bible.settings.customHighlightColors.findIndex(
        (c: CustomColor) => c.id === id
      )
      if (colorIndex !== -1) {
        state.bible.settings.customHighlightColors[colorIndex].hex = hex
        state.bible.settings.customHighlightColors[colorIndex].name = name
        state.bible.settings.customHighlightColors[colorIndex].type = type
      }
    })
    builder.addCase(deleteCustomColor, (state, action) => {
      const id = action.payload
      state.bible.settings.customHighlightColors =
        state.bible.settings.customHighlightColors.filter((c: CustomColor) => c.id !== id)
    })

    // Highlights
    builder.addCase(addHighlightAction, (state, action) => {
      state.bible.highlights = {
        ...state.bible.highlights,
        ...action.payload.selectedVerses,
      }
    })
    builder.addCase(removeHighlight, (state, action) => {
      Object.keys(action.payload.selectedVerses).forEach(key => {
        delete state.bible.highlights[key]
        removeEntityInTags(state, 'highlights', key)
      })
    })
    builder.addCase(changeHighlightColor, (state, action) => {
      Object.keys(action.payload.verseIds).forEach(key => {
        state.bible.highlights[key].color = action.payload.color
      })
    })

    // Word Annotations
    builder.addCase(addWordAnnotationAction, (state, action) => {
      const annotation = action.payload.annotation

      const selection = getSelectionRangeFromAnnotation(annotation)
      if (selection) {
        const idsToRemove = findOverlappingWordAnnotationIds(
          state.bible.wordAnnotations,
          annotation.version,
          selection
        )

        idsToRemove.forEach(id => removeWordAnnotationWithLinkedNote(state, id))
      }

      // Add the new annotation
      state.bible.wordAnnotations[annotation.id] = annotation
      backfillSystemRelations(state)
    })
    builder.addCase(updateWordAnnotationAction, (state, action) => {
      const { id, changes } = action.payload
      if (state.bible.wordAnnotations[id]) {
        state.bible.wordAnnotations[id] = {
          ...state.bible.wordAnnotations[id],
          ...changes,
        }
        backfillSystemRelations(state)
      }
    })
    builder.addCase(removeWordAnnotationAction, (state, action) => {
      const id = action.payload.id
      removeWordAnnotationWithLinkedNote(state, id)
      syncRelationProjections(state)
    })
    builder.addCase(changeWordAnnotationColorAction, (state, action) => {
      const { id, color } = action.payload
      if (state.bible.wordAnnotations[id]) {
        state.bible.wordAnnotations[id].color = color
      }
    })
    builder.addCase(changeWordAnnotationTypeAction, (state, action) => {
      const { id, type } = action.payload
      if (state.bible.wordAnnotations[id]) {
        state.bible.wordAnnotations[id].type = type
      }
    })
    builder.addCase(realignWordAnnotationsAction, (state, action) => {
      for (const [id, changes] of Object.entries(action.payload.updates)) {
        const annotation = state.bible.wordAnnotations[id]
        if (!annotation) continue
        annotation.ranges = changes.ranges
        annotation.textRevision = changes.textRevision
        if (changes.version) annotation.version = changes.version
      }
    })
    builder.addCase(removeWordAnnotationsInRangeAction, (state, action) => {
      const { version, start, end } = action.payload
      const selection = normalizeWordSelectionRange(start, end)
      const idsToRemove = findOverlappingWordAnnotationIds(
        state.bible.wordAnnotations,
        version,
        selection
      )

      idsToRemove.forEach(id => removeWordAnnotationWithLinkedNote(state, id))
      backfillSystemRelations(state)
    })

    // Links
    builder.addCase(addLinkAction, (state, action) => {
      state.bible.links = {
        ...state.bible.links,
        ...action.payload,
      }
      for (const [linkKey, link] of Object.entries(action.payload)) {
        const verseKeys = getSelectedVerseKeysFromAction(action, linkKey)
        if (!verseKeys.length) continue
        state.bible.relations = addExternalLinkSystemRelations({
          relations: state.bible.relations,
          linkKey,
          link,
          verseKeys,
        })
      }
      syncRelationProjections(state)
    })
    builder.addCase(updateLink, (state, action) => {
      const { key, data } = action.payload
      if (state.bible.links[key]) {
        state.bible.links[key] = {
          ...state.bible.links[key],
          ...data,
        }
        const link = state.bible.links[key]
        state.bible.relations = refreshExternalLinkSystemRelations({
          relations: state.bible.relations,
          linkKey: key,
          link,
        })
        syncRelationProjections(state)
      }
    })
    builder.addCase(deleteLink, (state, action) => {
      delete state.bible.links[action.payload]
      removeEntityInTags(state, 'links', action.payload)
      state.bible.relations = removeExternalLinkSystemRelations(
        state.bible.relations,
        action.payload
      )
      syncRelationProjections(state)
    })

    // Relations
    builder.addCase(addStudyRelationAction, (state, action) => {
      const relation = normalizeRelation(action.payload)
      if (hasDuplicateRelation(state.bible.relations, relation)) return
      state.bible.relations[relation.id] = relation
      state.bible.relationIndex = rebuildRelationIndexes(state.bible.relations)
      state.bible.relationPairs = rebuildRelationPairs(state.bible.relations)
    })
    builder.addCase(attachNoteToVerseAction, (state, action) => {
      attachNoteToVerse(state, action.payload.noteEndpoint, action.payload.verseEndpoint)
      syncRelationProjections(state)
    })
    builder.addCase(updateStudyRelation, (state, action) => {
      const currentRelation = state.bible.relations[action.payload.id]
      if (!currentRelation) return

      const relation = normalizeRelation({
        ...currentRelation,
        ...action.payload.changes,
        updatedAt: Date.now(),
      })

      if (hasDuplicateRelation(state.bible.relations, relation, relation.id)) return
      state.bible.relations[relation.id] = relation
      state.bible.relationIndex = rebuildRelationIndexes(state.bible.relations)
      state.bible.relationPairs = rebuildRelationPairs(state.bible.relations)
    })
    builder.addCase(deleteStudyRelation, (state, action) => {
      delete state.bible.relations[action.payload]
      state.bible.relationIndex = rebuildRelationIndexes(state.bible.relations)
      state.bible.relationPairs = rebuildRelationPairs(state.bible.relations)
    })

    // Notes
    builder.addCase(addNoteAction, (state, action) => {
      state.bible.notes = {
        ...state.bible.notes,
        ...action.payload,
      }
      for (const [noteId, note] of Object.entries(action.payload)) {
        if (!noteId.startsWith('annotation:')) {
          const verseKeys = getSelectedVerseKeysFromAction(action, noteId)
          if (!verseKeys.length) continue
          const noteEndpoint = createNoteEndpoint(noteId, getNoteTitle(note, ''))
          groupVerseKeysByChapter(verseKeys).forEach(verseKeyGroup => {
            const verseEndpoint = createVerseEndpoint(
              verseKeyGroup,
              verseKeyGroup.join('/'),
              note.version
            )
            upsertSystemRelation(
              state,
              createSystemRelation({
                id: getSystemRelationId('annotates', noteId, verseEndpoint),
                type: 'annotates',
                endpoints: [noteEndpoint, verseEndpoint],
                createdAt: note.date,
                updatedAt: note.date,
              })
            )
          })
        }
      }
      backfillSystemRelations(state)
    })
    builder.addCase(deleteNote, (state, action) => {
      delete state.bible.notes[action.payload]
      removeEntityInTags(state, 'notes', action.payload)
      removeSystemRelationsForEndpoint(state, `note:${action.payload}`)
      syncRelationProjections(state)
    })

    // Settings
    builder.addCase(setSettingsAlignContent, (state, action) => {
      state.bible.settings.alignContent = action.payload as 'left' | 'justify'
    })
    builder.addCase(setSettingsLineHeight, (state, action) => {
      state.bible.settings.lineHeight = action.payload
    })
    builder.addCase(setSettingsTextDisplay, (state, action) => {
      state.bible.settings.textDisplay = action.payload as 'inline' | 'block'
    })
    builder.addCase(setSettingsPreferredColorScheme, (state, action) => {
      state.bible.settings.preferredColorScheme = action.payload
    })
    builder.addCase(setSettingsPreferredLightTheme, (state, action) => {
      state.bible.settings.preferredLightTheme = action.payload
    })
    builder.addCase(setSettingsPreferredDarkTheme, (state, action) => {
      state.bible.settings.preferredDarkTheme = action.payload
    })
    builder.addCase(setSettingsNotesDisplay, (state, action) => {
      state.bible.settings.notesDisplay = action.payload as 'inline' | 'block'
    })
    builder.addCase(setSettingsLinksDisplay, (state, action) => {
      state.bible.settings.linksDisplay = action.payload
    })
    builder.addCase(setSettingsRelationsDisplay, (state, action) => {
      state.bible.settings.relationsDisplay = action.payload
    })
    builder.addCase(setSettingsTagsDisplay, (state, action) => {
      state.bible.settings.tagsDisplay = action.payload
    })
    builder.addCase(setSettingsCommentaires, (state, action) => {
      state.bible.settings.commentsDisplay = action.payload
    })
    builder.addCase(setSettingsInlineCommentariesEnabled, (state, action) => {
      state.bible.settings.inlineCommentariesEnabled = action.payload
      if (action.payload && !state.bible.settings.inlineCommentaries?.length) {
        state.bible.settings.inlineCommentaries = normalizeInlineCommentaries(
          state.bible.settings.commentarySelection,
          state.bible.settings.commentarySelection
        )
      }
    })
    builder.addCase(setSettingsInlineCommentaries, (state, action) => {
      state.bible.settings.inlineCommentaries = normalizeInlineCommentaries(
        action.payload,
        state.bible.settings.commentarySelection
      )
    })
    builder.addCase(setSettingsCommentarySelection, (state, action) => {
      state.bible.settings.commentarySelection = normalizeCommentarySelection(action.payload)
      state.bible.settings.inlineCommentaries = normalizeInlineCommentaries(
        state.bible.settings.inlineCommentaries,
        state.bible.settings.commentarySelection
      )
    })
    builder.addCase(reorderSettingsCommentarySelection, (state, action) => {
      const current = state.bible.settings.commentarySelection
      const requestedOrder = normalizeCommentarySelection(action.payload)
      const reordered = requestedOrder.filter(projectionId => current.includes(projectionId))

      // A DnD callback can finish after another interaction removed or added an item.
      // Reorder only the current selection: never restore a stale removed projection.
      current.forEach(projectionId => {
        if (!reordered.includes(projectionId)) reordered.push(projectionId)
      })
      state.bible.settings.commentarySelection = reordered
    })
    builder.addCase(setSettingsContextualInformationDisplay, (state, action) => {
      state.bible.settings.contextualInformationDisplay = action.payload
    })
    builder.addCase(setReadingModeSettings, (state, action) => {
      state.bible.settings.readingMode = {
        ...state.bible.settings.readingMode,
        ...action.payload,
      }
    })
    builder.addCase(setSettingsCardCollection, (state, action) => {
      state.bible.settings.cardCollection = action.payload
    })
    builder.addCase(setSettingsBookIntroductions, (state, action) => {
      state.bible.settings.bookIntroductions = action.payload
    })
    builder.addCase(setSettingsFooterAudio, (state, action) => {
      state.bible.settings.footerAudio = action.payload
    })
    builder.addCase(setFavoriteBibleVersions, (state, action) => {
      state.bible.settings.favoriteBibleVersions = action.payload
    })
    builder.addCase(setExpandedBibleVersionSections, (state, action) => {
      state.bible.settings.expandedBibleVersionSections = action.payload
    })
    builder.addCase(setHiddenBibleVersionSections, (state, action) => {
      state.bible.settings.hiddenBibleVersionSections = action.payload
    })
    builder.addCase(setSettingsRedWordsDisplay, (state, action) => {
      state.bible.settings.redWordsDisplay = action.payload
    })
    builder.addCase(increaseSettingsFontSizeScale, state => {
      if (state.bible.settings.fontSizeScale < 5) {
        state.bible.settings.fontSizeScale += 1
      }
    })
    builder.addCase(decreaseSettingsFontSizeScale, state => {
      if (state.bible.settings.fontSizeScale > -5) {
        state.bible.settings.fontSizeScale -= 1
      }
    })
    builder.addCase(setSettingsPress, (state, action) => {
      state.bible.settings.press = action.payload as 'shortPress' | 'longPress'
    })
    builder.addCase(changeColor, (state, action) => {
      const preferredColorScheme = state.bible.settings.preferredColorScheme
      const preferredDarkTheme = state.bible.settings.preferredDarkTheme
      const preferredLightTheme = state.bible.settings.preferredLightTheme
      const systemColorScheme = Appearance.getColorScheme()

      // Provide derived theme
      const currentTheme = (() => {
        if (preferredColorScheme === 'auto') {
          if (systemColorScheme === 'dark') {
            return preferredDarkTheme
          }
          return preferredLightTheme
        }

        if (preferredColorScheme === 'dark') return preferredDarkTheme
        return preferredLightTheme
      })()

      const colorName = action.payload.name
      const theme = currentTheme as CurrentTheme
      const storedColors = (state.bible.settings.colors ??= {})
      const themeColors = (storedColors[theme] ??= {})

      // A reset writes the theme's default rather than deleting it, so that the sync carries it.
      themeColors[colorName] = action.payload.color || getThemePalette(theme)[colorName]
    })
    builder.addCase(toggleSettingsShareVerseNumbers, state => {
      state.bible.settings.shareVerses.hasVerseNumbers =
        !state.bible.settings.shareVerses.hasVerseNumbers
    })
    builder.addCase(toggleSettingsShareLineBreaks, state => {
      state.bible.settings.shareVerses.hasInlineVerses =
        !state.bible.settings.shareVerses.hasInlineVerses
    })
    builder.addCase(toggleSettingsShareQuotes, state => {
      state.bible.settings.shareVerses.hasQuotes = !state.bible.settings.shareVerses.hasQuotes
    })
    builder.addCase(setDefaultColorName, (state, action) => {
      const { colorKey, name } = action.payload
      if (name) {
        // Créer l'objet seulement si on a une valeur à y mettre
        if (!state.bible.settings.defaultColorNames) {
          state.bible.settings.defaultColorNames = {}
        }
        state.bible.settings.defaultColorNames[
          colorKey as keyof typeof state.bible.settings.defaultColorNames
        ] = name
      } else if (state.bible.settings.defaultColorNames) {
        // Supprimer la clé seulement si l'objet existe
        delete state.bible.settings.defaultColorNames[
          colorKey as keyof typeof state.bible.settings.defaultColorNames
        ]
        // Supprimer l'objet entier s'il devient vide
        if (Object.keys(state.bible.settings.defaultColorNames).length === 0) {
          delete state.bible.settings.defaultColorNames
        }
      }
    })
    builder.addCase(setDefaultColorType, (state, action) => {
      const { colorKey, type } = action.payload
      if (type && type !== 'background') {
        // Créer l'objet seulement si on a une valeur à y mettre
        if (!state.bible.settings.defaultColorTypes) {
          state.bible.settings.defaultColorTypes = {}
        }
        state.bible.settings.defaultColorTypes[
          colorKey as keyof typeof state.bible.settings.defaultColorTypes
        ] = type
      } else if (state.bible.settings.defaultColorTypes) {
        // Supprimer la clé seulement si l'objet existe
        delete state.bible.settings.defaultColorTypes[
          colorKey as keyof typeof state.bible.settings.defaultColorTypes
        ]
        // Supprimer l'objet entier s'il devient vide
        if (Object.keys(state.bible.settings.defaultColorTypes).length === 0) {
          delete state.bible.settings.defaultColorTypes
        }
      }
    })
    builder.addCase(setDefaultBibleVersion, (state, action) => {
      state.bible.settings.defaultBibleVersion = action.payload
    })
    builder.addCase(setDefaultStrongBibleVersion, (state, action) => {
      state.bible.settings.defaultStrongBibleVersionId = action.payload
    })

    // Studies
    builder.addCase(updateStudy, (state, action) => {
      const { id, content, title, modified_at, created_at, tags } = action.payload

      state.bible.studies[id] = {
        ...state.bible.studies[id],
        ...(created_at && { created_at }),
        ...(modified_at && { modified_at }),
        ...(title && { title }),
        ...(content && { content }),
        ...(tags && { tags }),
        user: {
          id: state.id,
          displayName: state.displayName,
          photoUrl: state.photoURL,
        },
        id,
      }
    })
    builder.addCase(addStudies, (state, action) => {
      state.bible.studies = action.payload
    })
    builder.addCase(deleteStudy, (state, action) => {
      delete state.bible.studies[action.payload]
      removeEntityInTags(state, 'studies', action.payload)
    })
    builder.addCase(publishStudyAction, (state, action) => {
      const study = state.bible.studies[action.payload.id]
      study.published = action.payload.publish
      study.modified_at = Date.now()
    })

    // Tags
    builder.addCase(addTag, (state, action) => {
      const { id, name } = action.payload
      state.bible.tags[id] = {
        id,
        date: Date.now(),
        name,
      }
    })
    builder.addCase(updateTag, (state, action) => {
      const { id, value } = action.payload
      renameTagAssignment(state.bible, id, value)
    })
    builder.addCase(removeTag, (state, action) => {
      removeTagAssignments(state.bible, action.payload)
    })
    builder.addCase(toggleTagEntity, (state, action) => {
      const { item, tagId } = action.payload
      toggleTagAssignment(state.bible, item, tagId)
    })

    // Version Update
    builder.addCase(setVersionUpdated, (state, action) => {
      state.needsUpdate[action.payload] = false
    })
    builder.addCase(getVersionUpdate.fulfilled, (state, action) => {
      state.needsUpdate = { ...state.needsUpdate, ...action.payload }
    })
    builder.addCase(getDatabaseUpdate.fulfilled, (state, action) => {
      state.needsUpdate = { ...state.needsUpdate, ...action.payload }
    })
  },
})

// Export actions
export const {
  verifyEmail,
  setFontFamily,
  saveAllLogsAsSeen,
  onUserLoginSuccess,
  onUserLogout,
  onUserUpdateProfile,
  receiveLiveUpdates,
  startUserDataSync,
  finishUserDataSync,
  markUserDataSyncCollectionLoaded,
  receiveSubcollectionUpdates,
  importData,
  setNotificationVOD,
  setDailyMeditation,
  setNotificationId,
  toggleCompareVersion,
  resetCompareVersion,
  addChangelog,
  getChangelogFail,
  appFetchData,
  appFetchDataFail,
} = userSlice.actions

// Export action type constants for backward compatibility
export const USER_LOGIN_SUCCESS = onUserLoginSuccess.type
export const USER_UPDATE_PROFILE = onUserUpdateProfile.type
export const USER_LOGOUT = onUserLogout.type
export const SAVE_ALL_LOGS_AS_SEEN = saveAllLogsAsSeen.type
export const SET_NOTIFICATION_VOD = setNotificationVOD.type
export const SET_NOTIFICATION_ID = setNotificationId.type
export const TOGGLE_COMPARE_VERSION = toggleCompareVersion.type
export const RESET_COMPARE_VERSION = resetCompareVersion.type
export const GET_CHANGELOG_SUCCESS = addChangelog.type
export const GET_CHANGELOG_FAIL = getChangelogFail.type
export const SET_FONT_FAMILY = setFontFamily.type
export const APP_FETCH_DATA = appFetchData.type
export const APP_FETCH_DATA_FAIL = appFetchDataFail.type
export const EMAIL_VERIFIED = verifyEmail.type
export const RECEIVE_LIVE_UPDATES = receiveLiveUpdates.type
export const RECEIVE_SUBCOLLECTION_UPDATES = receiveSubcollectionUpdates.type
export const IMPORT_DATA = importData.type
export default userSlice.reducer
