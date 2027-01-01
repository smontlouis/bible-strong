import type { SearchFilters } from './searchFilters'
import { produce } from 'immer'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { atom, getDefaultStore, type Getter, PrimitiveAtom } from 'jotai/vanilla'
import { selectAtom, splitAtom } from 'jotai/vanilla/utils'
import { shallowEqual } from 'react-redux'

import books, { Book } from '~assets/bible_versions/books-desc'
import generateUUID from '~helpers/generateUUID'
import { StrongReference, StudyNavigateBibleType, VerseIds } from '~common/types'
import type { StrongIdentityKind } from '~helpers/strongIdentities'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import { storage } from '~helpers/storage'
import { versions } from '~helpers/bibleVersions'
import { getDefaultBibleVersion } from '~helpers/languageUtils'
import { isReceived, markReceived } from './receivedTabGroups'
import i18n, { getAppResourceLanguage, getLanguage } from '~i18n'
import {
  clampTabIndex,
  keepLocalTabGroupsState,
  updateTabGroupActiveIndex,
  updateTabGroupTabs,
} from './tabWorkspace'
import {
  findSelectingText,
  followsVerses,
  followWord,
  getLeadTab,
  getTabChain,
  hasSelectedVerses,
  isBibleText,
  isLinkedBible,
  linkPlacedTab,
  showPlace,
  toggleTabChain,
  type ReadingPlace,
} from './tabFollowing'
import type { StrongSelection } from '~helpers/strongSelection'
import {
  findTabTable,
  floatTab,
  getLaidColumns,
  getSmallTabIds,
  getTabColumns,
  getTabFloats,
  getTableTabIds,
  hasFloatRoom,
  isSameTabColumns,
  placeTabBeside,
  putTabBack,
  replaceTableTab,
  resizeTabTable,
  restoreTabs,
  separateTab,
  setTabSmall,
  type TabColumn,
  type TabSide,
  type TabTable,
} from './tabTables'
import {
  getColumnFrame,
  getFirstWindow,
  getFloatFrame,
  toTabFloat,
  type TabFrame,
} from './tabWindows'
import { readingScreenOpenAtom } from './readingMode'
import type { BibleVersionCoverage } from '~helpers/biblesDb'
import { selectBibleTabVersion } from '~helpers/bibleTabVersionSelection'
import { type StrongBibleVersionId, type StrongMode } from '~helpers/strongBiblePublications'
import type { InterlinearMode } from '~helpers/interlinearBiblePublications'
import type { ResourceLanguage } from '~helpers/databaseTypes'
import {
  materializeParallelTextModes,
  resetParallelColumnTextModes,
  setBibleColumnTextModes,
  getHiddenColumnTextModes,
  type BibleColumnTextModes,
  type BibleTextModeColumn,
} from '~helpers/bibleColumnTextModes'
import { migrateLegacyBibleTabData } from '../migrations/legacyBibleVersionMigration'
import { omitSessionTabPreview, withTabPreviewUri, withoutLegacyTabPreview } from './tabPreview'
import { appLogger } from '~helpers/agentObservability'
import { useBibleRouteNavigation } from './bibleRouteNavigation'
import { setSelectedVersesVersion } from './bibleSelectionVersion'
import { showList } from './tabLists'
import {
  clearVerseSelection,
  getAdjacentChapter,
  isBookIntroduction,
  openAdjacentChapter,
  selectVerse,
  setParallelColumnVersion,
  unselectVerse,
} from './bibleTabRecipes'

// ============================================================================
// SHARED BIBLE DOM (single WebView instance for all Bible tabs)
// ============================================================================

import type { WebViewProps } from '~features/bible/BibleDOM/BibleDOMWrapper'

// ============================================================================
// TAB TYPES
// ============================================================================

export type TabBase = {
  id: string
  title: string
  isRemovable: boolean
  hasBackButton?: boolean
  /**
   * Screenshot shown in the switcher: a JPEG file on native, a data URI held for the session
   * on the web. It never leaves the device (see `withoutTabPreview`).
   */
  previewUri?: string
}

export type VersionCode = keyof typeof versions
export type BookName = (typeof books)[number]['Nom']
export type SelectedVerses = VerseIds
export type BibleContextDisplayMode = 'focused' | 'fullChapter'

export { getSelectedVersesVersion } from './bibleSelectionVersion'

import { getBibleContextDisplayMode } from './bibleTabRecipes'
export { getBibleContextDisplayMode, isBookIntroduction } from './bibleTabRecipes'

/** A reading-plan passage: one book, from a first to a last chapter. */
export type BiblePlanPassage = {
  book: number
  startChapter: number
  endChapter: number
  /** The element of a plan day this passage is, so that the reader can lead on to the next. */
  entity?: { planId: string; readingSliceId: string; entitySliceId: string }
}

export interface BibleTab extends TabBase {
  type: 'bible'
  data: {
    selectedVersion: VersionCode
    strongMode?: StrongMode
    strongBibleSourceVersionId?: StrongBibleVersionId
    interlinearMode?: InterlinearMode
    interlinearLocale?: ResourceLanguage
    selectedBook: Book
    selectedChapter: number
    selectedVerse: number
    /**
     * The reader shows the introduction of the selected book, before its first chapter (ADR-0121).
     * `selectedChapter` stays the first chapter, so a build without introductions opens it.
     */
    bookIntro?: boolean
    parallelVersions: VersionCode[]
    /** Parallel reading: the Strong and interlinear modes of each parallel version, by position. */
    parallelTextModes?: BibleColumnTextModes[]
    temp: {
      selectedBook: Book
      selectedChapter: number
      selectedVerse: number
      /** The book selector chose the introduction of `selectedBook`. */
      bookIntro?: boolean
    }
    selectedVerses: SelectedVerses
    /** Parallel reading: the version the verses were selected in. Absent: the main version. */
    selectedVersesVersion?: VersionCode
    selectionMode: 'grid' | 'list'
    focusVerses?: (string | number)[]
    isSelectionMode: StudyNavigateBibleType | undefined
    contextDisplayMode?: BibleContextDisplayMode
    isReadOnly?: boolean
    /** Plan mode: the reader stays within this passage until the reader leaves the mode. */
    planPassage?: BiblePlanPassage
    entityReference?: {
      verseKeys: string[]
      preferredVersion?: VersionCode
    }
  }
}

export interface SearchTab extends TabBase {
  type: 'search'
  data: {
    searchValue: string
    draftSearchValue?: string
    filters?: SearchFilters
  }
}

export interface CompareTab extends TabBase {
  type: 'compare'
  data: {
    selectedVerses: SelectedVerses
    strongMode?: boolean
    // The version the verses were selected in: each compared version shows the verses that
    // correspond to them in its own numbering. Absent: the keys are read as they are.
    sourceVersion?: VersionCode
  }
}

export interface StrongTab extends TabBase {
  type: 'strong'
  data: {
    book?: number
    reference?: string
    strongReference?: StrongReference
    strongBibleVersionId?: StrongBibleVersionId
    identityKind?: StrongIdentityKind
    identityCode?: string
    bibleVersion?: string
    clickedWord?: string
    bibleChapter?: number
    bibleVerse?: number
    morphologyCodes?: string[]
  }
}

export interface NaveTab extends TabBase {
  type: 'nave'
  data: {
    language?: 'fr' | 'en'
    name_lower?: string
    name?: string
  }
}

export interface DictionaryTab extends TabBase {
  type: 'dictionary'
  data: {
    word?: string
    entryId?: number
    correspondenceId?: string
    work?: string
    resourceId?: string
    dictionaryTitle?: string
    language?: ResourceLanguage
    directory?: boolean
  }
}

export interface StudyTab extends TabBase {
  type: 'study'
  data: {
    studyId?: string
  }
}

export interface NotesTab extends TabBase {
  type: 'notes'
  data: {
    noteId?: string // undefined = list, defined = detail
  }
}

export interface PlanTab extends TabBase {
  type: 'plan'
  data: {
    planId: string
    readingSliceId?: string
    meditationDate?: string
  }
}

export interface TimelineTab extends TabBase {
  type: 'timeline'
  data: {
    language?: 'fr' | 'en'
    /** The year under the middle of the view, where the timeline reopens. */
    year?: number
    /** The period the tab opens on, by index: what tabs kept before the timeline had one axis. */
    sectionIndex?: number
    /** The event the tab opens on. */
    eventSlug?: string
    /** What tabs kept of their event before the timeline had one axis; no longer read. */
    event?: {
      dateLabel?: string
      slug: string
      title: string
      titleEn: string
      image?: string
      start: number
      end: number
      sectionIndex?: number
    }
  }
}

export interface NewTab extends TabBase {
  type: 'new'
  data: Record<string, never>
}

export interface CommentaryTab extends TabBase {
  type: 'commentary'
  data: {
    verse: string
    /**
     * The Bible the verse was read in: commentaries number some verses otherwise (LSG Mal 3:23 is
     * KJV Mal 4:5). The default version when absent, as in tabs opened before it was kept.
     */
    version?: VersionCode
    /** Several verses, `verse` being the first one; none: the whole chapter of `verse`. */
    verses?: string[]
  }
}

export interface CommentaryResourceTab extends TabBase {
  type: 'commentary-resource'
  data: {
    projectionId: string
    book: number
    chapter: number
    sectionId?: string
    /** Only what bears on these verses, in the numbering of `version`, the Bible they are from. */
    verseKeys?: string[]
    version?: VersionCode
  }
}

export type TabItem =
  | BibleTab
  | SearchTab
  | CompareTab
  | StrongTab
  | NaveTab
  | DictionaryTab
  | StudyTab
  | NotesTab
  | PlanTab
  | TimelineTab
  | CommentaryTab
  | CommentaryResourceTab
  | NewTab

export const tabTypes = [
  'bible',
  'search',
  'compare',
  'plan',
  'timeline',
  'study',
  'notes',
  'strong',
  'nave',
  'dictionary',
  'commentary',
] as const

// ============================================================================
// TAB GROUP TYPES
// ============================================================================

export const GROUP_COLORS = [
  '#636e72', // Grey
  '#81ecec', // Cyan
  '#74b9ff', // Bleu
  '#a29bfe', // Violet
  '#fd79a8', // Rose
  '#ff7675', // Rouge
  '#fdcb6e', // Jaune
  '#55efc4', // Vert menthe
  '#ffeaa7', // Jaune pâle
] as const

export type GroupColor = (typeof GROUP_COLORS)[number]

export interface TabGroup {
  /** Shared display position; legacy groups fall back to creation order. */
  sortOrder?: number
  id: string
  name: string
  color?: string
  isDefault: boolean
  isCollapsed?: boolean
  tabs: TabItem[]
  activeTabIndex: number
  /** Tabs of this group laid side by side (ADR-0137). */
  tables?: TabTable[]
  createdAt: number
  updatedAt: number
}

export const MAX_TAB_GROUPS = 8
export const DEFAULT_GROUP_ID = 'default-group'

// ============================================================================
// DEFAULT FACTORIES
// ============================================================================

/** A passage chosen in the book selector is read in its chapter: the focus it was chosen from ends. */
export const chapterReading = {
  focusVerses: undefined,
  contextDisplayMode: 'fullChapter',
} as const satisfies Partial<BibleTab['data']>

export const getDefaultBibleTab = (version?: VersionCode): BibleTab => ({
  id: `bible-${generateUUID()}`,
  isRemovable: true,
  title: `${i18n.t('Genèse')} 1:1`,
  type: 'bible',
  data: {
    selectedVersion: version || getDefaultBibleVersion(getLanguage()),
    strongMode: 'hidden',
    interlinearMode: 'hidden',
    selectedBook: { Numero: 1, Nom: 'Genèse', Chapitres: 50 },
    selectedChapter: 1,
    selectedVerse: 1,
    parallelVersions: [],
    temp: {
      selectedBook: { Numero: 1, Nom: 'Genèse', Chapitres: 50 },
      selectedChapter: 1,
      selectedVerse: 1,
    },
    selectedVerses: {}, // highlighted verses,
    selectionMode: 'grid',
    focusVerses: undefined,
    isSelectionMode: undefined,
    contextDisplayMode: 'fullChapter',
    isReadOnly: false,
  },
})

export const createDefaultGroup = (version?: VersionCode): TabGroup => ({
  id: DEFAULT_GROUP_ID,
  name: i18n.t('Principal'),
  isDefault: true,
  tabs: [getDefaultBibleTab(version)],
  activeTabIndex: 0,
  createdAt: 0,
  updatedAt: 0,
})

export const getDefaultData = <T extends TabItem>(
  type: TabItem['type']
): { title?: TabItem['title']; data: T['data'] } => {
  switch (type) {
    case 'bible': {
      return { data: getDefaultBibleTab().data }
    }
    case 'search': {
      return {
        data: {
          searchValue: '',
        },
      }
    }
    case 'compare': {
      return {
        data: {
          selectedVerses: {
            '1-1-1': true,
          },
        },
      }
    }
    case 'strong': {
      return {
        title: i18n.t('Lexique'),
        data: {},
      }
    }
    case 'nave': {
      return {
        title: i18n.t('Thèmes Nave'),
        data: {},
      }
    }
    case 'dictionary': {
      return {
        title: i18n.t('Dictionnaire'),
        data: {},
      }
    }
    case 'study': {
      return {
        title: i18n.t('Études'),
        data: {},
      }
    }
    case 'notes': {
      return {
        title: i18n.t('Notes'),
        data: {},
      }
    }
    case 'plan': {
      return {
        title: i18n.t('Plans'),
        data: {
          planId: '',
        },
      }
    }
    case 'timeline': {
      return {
        title: i18n.t('Chronologie de la Bible'),
        data: {},
      }
    }
    case 'commentary': {
      return {
        data: {
          verse: '1-1-1',
        },
      }
    }
    default: {
      return { data: {} }
    }
  }
}

// ============================================================================
// MIGRATIONS
// ============================================================================

// Migration function to convert old tab types to unified types
const migrateTabTypes = (tab: TabItem): TabItem => {
  // Migrate old plural types to unified singular types with empty data
  const tabType = tab.type as string
  if (tabType === 'strongs') {
    return {
      ...tab,
      type: 'strong',
      data: {},
    } as StrongTab
  }
  if (tabType === 'naves') {
    return {
      ...tab,
      type: 'nave',
      data: {},
    } as NaveTab
  }
  if (tabType === 'dictionaries') {
    return {
      ...tab,
      type: 'dictionary',
      data: {},
    } as DictionaryTab
  }
  return tab
}

// Migration function to make all existing tabs removable
const migrateTabsToRemovable = (tabs: TabItem[]): TabItem[] => {
  return tabs.map(tab => {
    // First migrate old tab types. The inline preview of earlier versions is dropped rather than
    // turned into a file: the switcher takes a new one the next time the tab is shown.
    tab = withoutLegacyTabPreview(migrateTabTypes(tab))
    if (tab.type === 'bible') {
      tab = {
        ...tab,
        data: materializeParallelTextModes(
          migrateLegacyBibleTabData(
            tab.data as BibleTab['data'] & {
              selectedVersion: string
            }
          )
        ),
      }
    }

    const needsIdMigration = tab.id === 'bible'
    const needsRemovableMigration = tab.isRemovable === false

    if (needsIdMigration || needsRemovableMigration) {
      return {
        ...tab,
        id: needsIdMigration ? `bible-${generateUUID()}` : tab.id,
        isRemovable: true,
      }
    }
    return tab
  })
}

// Migration function for tab groups
const migrateTabGroups = (groups: TabGroup[]): TabGroup[] => {
  // If valid tab groups structure exists, apply tab migrations and return
  if (groups.length > 0 && groups[0].tabs !== undefined) {
    let collapsedIds: unknown = []
    try {
      collapsedIds = JSON.parse(storage.getString('collapsedWorkspaceGroups') || '[]')
    } catch {
      /* Ignore malformed legacy display preferences. */
    }
    return groups.map(group => ({
      ...group,
      isCollapsed: group.isDefault
        ? false
        : (group.isCollapsed ?? (Array.isArray(collapsedIds) && collapsedIds.includes(group.id))),
      tabs: migrateTabsToRemovable(group.tabs),
    }))
  }

  // Try to migrate from old tabsAtom storage key
  try {
    const oldTabsJson = storage.getString('tabsAtom')
    const oldActiveIndexJson = storage.getString('activeTabIndexAtomOriginal')

    if (oldTabsJson) {
      const oldTabs = JSON.parse(oldTabsJson) as TabItem[]
      if (oldTabs.length > 0) {
        const activeIndex = oldActiveIndexJson ? JSON.parse(oldActiveIndexJson) : 0
        const migratedTabs = migrateTabsToRemovable(oldTabs)

        console.log('[TabGroups] Migrating', oldTabs.length, 'tabs from old storage')

        return [
          {
            id: DEFAULT_GROUP_ID,
            name: i18n.t('Principal'),
            isDefault: true,
            tabs: migratedTabs,
            activeTabIndex: Math.min(activeIndex, oldTabs.length - 1),
            createdAt: 0,
            updatedAt: 0,
          },
        ]
      }
    }
  } catch (e) {
    appLogger.captureError('startup', 'tab_groups.legacy_storage_migration_failed', e)
    console.error('[TabGroups] Migration from old storage failed:', e)
  }

  // Fallback: create default group
  return [createDefaultGroup()]
}

// ============================================================================
// CONSTANTS
// ============================================================================

const maxCachedTabs = 5

/** The Tabs that stay mounted: the last ones worked in, and `keptTabIds` whatever their number. */
const limitCache = (recentTabIds: string[], keptTabIds: string[]) => {
  let room = Math.max(maxCachedTabs, keptTabIds.length + 1)
  room -= recentTabIds.filter(id => keptTabIds.includes(id)).length
  return recentTabIds.filter(id => keptTabIds.includes(id) || room-- > 0)
}

// ============================================================================
// CORE GROUP ATOMS
// ============================================================================

// Main groups atom with persistence
// Every page of the workspace open in the browser shares one storage: a page follows the Tabs
// the others open, move and close, and keeps its own active Tab and selection (ADR-0108).
export const tabGroupsAtom = atomWithAsyncStorage<TabGroup[]>(
  'tabGroupsAtom',
  [createDefaultGroup()],
  {
    migrate: migrateTabGroups,
    replacer: omitSessionTabPreview,
    mergeFromOtherPages: followTabGroupsOfOtherPage,
  }
)

// Active group ID (persisted)
export const activeGroupIdAtom = atomWithAsyncStorage<string>('activeGroupIdAtom', DEFAULT_GROUP_ID)

function followTabGroupsOfOtherPage(written: TabGroup[], current: TabGroup[]): TabGroup[] {
  const groups = keepLocalTabGroupsState(written, current)
  const store = getDefaultStore()
  // The other page deleted the group this one shows: this one moves to the first group.
  if (!groups.some(group => group.id === store.get(activeGroupIdAtom))) {
    queueMicrotask(() => store.set(activeGroupIdAtom, groups[0]?.id ?? DEFAULT_GROUP_ID))
  }
  return groups
}

// Persisted atom for global parallel versions preference
export const savedParallelVersionsAtom = atomWithAsyncStorage<VersionCode[]>(
  'savedParallelVersions',
  []
)

// Persisted atom for parallel column width preference (75 or 50 percent)
export type ParallelColumnWidth = 100 | 75 | 50
export const parallelColumnWidthAtom = atomWithAsyncStorage<ParallelColumnWidth>(
  'parallelColumnWidth',
  50
)

// Persisted atom for parallel display mode preference (horizontal or vertical)
export type ParallelDisplayMode = 'horizontal' | 'vertical'
export const parallelDisplayModeAtom = atomWithAsyncStorage<ParallelDisplayMode>(
  'parallelDisplayMode',
  'horizontal'
)

// Get current active group (derived)
export const activeGroupAtom = atom(get => {
  const groups = get(tabGroupsAtom)
  const activeId = get(activeGroupIdAtom)
  return groups.find(g => g.id === activeId) || groups[0] || createDefaultGroup()
})

// Number of groups
export const groupsCountAtom = atom(get => get(tabGroupsAtom).length)

// ============================================================================
// BACKWARD COMPATIBLE ATOMS (for existing consumers)
// ============================================================================

// Get/set tabs for current group - this replaces the old tabsAtom
// Supports both direct values and updater functions for backward compatibility
export const tabsAtom = atom(
  get => {
    const activeGroup = get(activeGroupAtom)
    return activeGroup.tabs
  },
  (get, set, newTabsOrUpdater: TabItem[] | ((prev: TabItem[]) => TabItem[])) => {
    const groups = get(tabGroupsAtom)
    const activeId = get(activeGroupIdAtom)
    const currentTabs = get(activeGroupAtom).tabs

    // Support updater function pattern: setTabs(prev => [...prev, newTab])
    const newTabs =
      typeof newTabsOrUpdater === 'function' ? newTabsOrUpdater(currentTabs) : newTabsOrUpdater

    set(tabGroupsAtom, updateTabGroupTabs(groups, activeId, newTabs))
  }
)

// Sets the preview of a tab without marking its group as changed (see `withTabPreviewUri`).
export const setTabPreviewAtom = atom(
  null,
  (get, set, { tabId, uri }: { tabId: string; uri: string }) => {
    const groups = get(tabGroupsAtom)
    const next = withTabPreviewUri(groups, tabId, uri)
    if (next !== groups) set(tabGroupsAtom, next)
  }
)

// Split atom for fine-grained tab updates
export const tabsAtomsAtom = splitAtom(tabsAtom, tab => tab.id)

// ============================================================================
// PER-GROUP ATOMS (for buffered groups optimization)
// ============================================================================

// Create a tabs atom for a specific group by ID
const createGroupTabsAtom = (groupId: string) =>
  atom(
    get => {
      const groups = get(tabGroupsAtom)
      const group = groups.find(g => g.id === groupId)
      return group?.tabs ?? []
    },
    (get, set, newTabsOrUpdater: TabItem[] | ((prev: TabItem[]) => TabItem[])) => {
      const groups = get(tabGroupsAtom)
      const group = groups.find(g => g.id === groupId)
      if (!group) return

      const currentTabs = group.tabs
      const newTabs =
        typeof newTabsOrUpdater === 'function' ? newTabsOrUpdater(currentTabs) : newTabsOrUpdater

      set(tabGroupsAtom, updateTabGroupTabs(groups, groupId, newTabs))
    }
  )

// Cache for per-group split atoms to avoid recreation
// Use the same type as tabsAtomsAtom for consistency
const groupTabsAtomCache = new Map<string, typeof tabsAtomsAtom>()

// Get split atoms for a specific group (cached)
export const getGroupTabsAtomsAtom = (groupId: string) => {
  if (!groupTabsAtomCache.has(groupId)) {
    const groupTabsAtom = createGroupTabsAtom(groupId)
    groupTabsAtomCache.set(
      groupId,
      splitAtom(groupTabsAtom, tab => tab.id)
    )
  }
  return groupTabsAtomCache.get(groupId)!
}

// Cleanup function for when groups are deleted
export const cleanupGroupTabsAtomCache = (groupId: string) => {
  groupTabsAtomCache.delete(groupId)
}

// Derived atom for buffered group IDs (active + adjacent groups)
export const bufferedGroupIdsAtom = atom(get => {
  const groups = get(tabGroupsAtom)
  const activeId = get(activeGroupIdAtom)
  const activeIndex = groups.findIndex(g => g.id === activeId)

  if (activeIndex === -1) return [activeId]

  const buffered: string[] = [activeId]

  // Add left neighbor
  if (activeIndex > 0) {
    buffered.push(groups[activeIndex - 1].id)
  }

  // Add right neighbor
  if (activeIndex < groups.length - 1) {
    buffered.push(groups[activeIndex + 1].id)
  }

  return buffered
})

// Number of tabs in current group
export const tabsCountAtom = atom(get => get(tabsAtom).length)

// Legacy atom - kept for compatibility but no longer used directly
export const activeTabIndexAtomOriginal = atomWithAsyncStorage<number>(
  'activeTabIndexAtomOriginal',
  0
)

// Active tab index - now stored in the group
export const activeTabIndexAtom = atom(
  get => {
    const activeGroup = get(activeGroupAtom)
    const tabsAtoms = get(tabsAtomsAtom)

    // Bounds checking
    return clampTabIndex(activeGroup.activeTabIndex, tabsAtoms.length)
  },
  (get, set, value: number) => {
    const groups = get(tabGroupsAtom)
    const activeId = get(activeGroupIdAtom)

    // Update the active tab index in the group
    set(tabGroupsAtom, updateTabGroupActiveIndex(groups, activeId, value))

    // Update cache - always persist to storage (LRU behavior: move to front)
    if (value !== -1) {
      const tabsAtoms = get(tabsAtomsAtom)
      if (value >= 0 && value < tabsAtoms.length) {
        const tab = get(tabsAtoms[value])
        const tabId = tab.id

        const cachedTabIds = get(cachedTabIdsAtom)
        // Always persist: move tab to front, remove duplicates, limit size
        const recentTabIds = [tabId, ...cachedTabIds.filter(id => id !== tabId)]
        // Those laid with it stay mounted, out of sight or not
        const table = get(sideBySideTabsAtom) ? get(activeTabTableAtom) : undefined
        set(cachedTabIdsAtom, limitCache(recentTabIds, table ? getTableTabIds(table) : [tabId]))
      }
    }
  }
)

// Active tab ID (derived) - uses stable tab.id instead of atom.toString()
export const activeTabIdAtom = atom(get => {
  const tabsAtoms = get(tabsAtomsAtom)
  const activeTabIndex = get(activeTabIndexAtom)

  if (activeTabIndex < 0 || activeTabIndex >= tabsAtoms.length) {
    return ''
  }

  const tab = get(tabsAtoms[activeTabIndex])
  return tab.id
})

// @deprecated Use activeTabIdAtom instead
export const activeAtomIdAtom = activeTabIdAtom

// ============================================================================
// TABS SIDE BY SIDE (ADR-0137)
// ============================================================================

/**
 * Hidden setting: Tabs kept together, side by side where the web has room for it and one at a time
 * on a phone, tried before everyone gets it. On from the start in development.
 */
export const sideBySideTabsAtom = atomWithAsyncStorage<boolean>(
  'sideBySideTabs',
  process.env.NODE_ENV === 'development'
)

/** Width of the web workspace's reader (ReaderColumns); always 0 elsewhere: no columns there. */
export const readerWidthAtom = atom(0)
export const readerHeightAtom = atom(0)

/** Whether Tabs can stand side by side here: the setting is on, in the web workspace. */
export const hasReaderColumnsAtom = atom(get => get(readerWidthAtom) > 0)

/** The Tabs kept together with the active one, where they are read one at a time. */
export const keptTogetherAtom = atom(get => {
  if (!get(sideBySideTabsAtom) || get(hasReaderColumnsAtom)) return undefined
  return get(activeTabTableAtom)
})

/** Widths of the columns while their edge is being dragged: written to the table once let go of. */
export const tabColumnWidthsAtom = atom<{ tableId: string; widths: number[] } | null>(null)

/** The Tab shown alone for a while, those laid beside it out of sight. */
export const enlargedTabIdAtom = atom<string | null>(null)

/** The table of the active Tab, if it is laid beside others. */
export const activeTabTableAtom = atom(get =>
  findTabTable(get(activeGroupAtom), get(activeTabIdAtom))
)

/** The Tabs above the columns, or put away. `level`: the last one worked in is in front. */
export type TabWindow = { tabId: string; frame: TabFrame; level: number }

const isSameValue = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

const liftedTableAtom = atom(get => {
  if (!get(sideBySideTabsAtom) || get(readingScreenOpenAtom)) return undefined
  if (!hasFloatRoom(get(readerWidthAtom)) || !get(readerHeightAtom)) return undefined
  if (get(enlargedTabIdAtom) === get(activeTabIdAtom)) return undefined
  return get(activeTabTableAtom)
})

/** The Tabs put away, whose names stand at the bottom of the reader. Never the active one. */
export const smallTabIdsAtom = selectAtom(
  atom(get => {
    const table = get(liftedTableAtom)
    const activeTabId = get(activeTabIdAtom)
    return table ? getSmallTabIds(table).filter(tabId => tabId !== activeTabId) : []
  }),
  tabIds => tabIds,
  shallowEqual
)

/** The windows on screen, above the columns. */
export const tabWindowsAtom = selectAtom(
  atom<TabWindow[]>(get => {
    const table = get(liftedTableAtom)
    if (!table) return []
    const reader = { width: get(readerWidthAtom), height: get(readerHeightAtom) }
    const small = get(smallTabIdsAtom)
    const recentTabIds = [get(activeTabIdAtom), ...get(cachedTabIdsStorageAtom)]
    const getAge = (tabId: string) => {
      const age = recentTabIds.indexOf(tabId)
      return age < 0 ? recentTabIds.length : age
    }
    const floats = getTabFloats(table).filter(({ tabId }) => !small.includes(tabId))
    const byAge = floats.map(({ tabId }) => tabId).sort((a, b) => getAge(b) - getAge(a))
    return floats.map(float => ({
      tabId: float.tabId,
      frame: getFloatFrame(float, reader),
      level: byAge.indexOf(float.tabId),
    }))
  }),
  windows => windows,
  isSameValue
)

/**
 * The Tabs on screen side by side, the active one among them, or null when it stands alone. One Tab
 * is active, the one the reader works in: shortcuts, Strobi and the reading journal follow it.
 */
export const tabColumnsAtom = selectAtom(
  atom<TabColumn[] | null>(get => {
    if (!get(sideBySideTabsAtom) || get(readingScreenOpenAtom)) return null
    const table = get(activeTabTableAtom)
    if (!table || get(enlargedTabIdAtom) === get(activeTabIdAtom)) return null
    const dragged = get(tabColumnWidthsAtom)
    const activeTabId = get(activeTabIdAtom)
    // Put away, a Tab selected by any other way than its name is shown all the same.
    return getTabColumns(setTabSmall(get(activeGroupAtom), activeTabId, false), activeTabId, {
      width: get(readerWidthAtom),
      height: get(readerHeightAtom),
      widths: dragged?.tableId === table.id ? dragged.widths : undefined,
      recentTabIds: get(cachedTabIdsStorageAtom),
    })
  }),
  columns => columns,
  isSameTabColumns
)

/** Whether the Tabs have a bar under them: where they can be laid side by side, be there one or more. */
export const hasReaderBarAtom = atom(
  get =>
    get(sideBySideTabsAtom) && !get(readingScreenOpenAtom) && hasFloatRoom(get(readerWidthAtom))
)

/** Whether a Tab can be laid beside those on screen. Past the room, the last ones take turns. */
export const canAddBesideAtom = atom(
  get => get(hasReaderBarAtom) && get(enlargedTabIdAtom) !== get(activeTabIdAtom)
)

/** The Tabs out of sight while the active one is shown alone. */
export const behindEnlargedAtom = selectAtom(
  atom(get => {
    const enlargedTabId = get(enlargedTabIdAtom)
    const table = get(sideBySideTabsAtom) ? get(activeTabTableAtom) : undefined
    if (!table || !enlargedTabId || enlargedTabId !== get(activeTabIdAtom)) return []
    return getTableTabIds(table).filter(tabId => tabId !== enlargedTabId)
  }),
  tabIds => tabIds,
  shallowEqual
)

/** Every Tab on screen: the active one, those laid beside it and those that float above. */
export const visibleTabIdsAtom = selectAtom(
  atom(get => {
    const columns = get(tabColumnsAtom)
    if (!columns) return [get(activeTabIdAtom)]
    return [...columns, ...get(tabWindowsAtom)].map(({ tabId }) => tabId)
  }),
  tabIds => tabIds,
  shallowEqual
)

/** The Bible text last worked in, by table: it leads when another kind of Tab is active. */
const leadTabIdsAtom = atom<Record<string, string>>({})

/** The Bible text the Tabs beside it follow, if the active Tab is laid beside others. */
export const leadTabIdAtom = atom(
  get => {
    const table = get(activeTabTableAtom)
    if (!table) return undefined
    const group = get(activeGroupAtom)
    const activeTabId = get(activeTabIdAtom)
    const isActiveText = isBibleText(group.tabs.find(tab => tab.id === activeTabId))
    return getLeadTab(group, table, isActiveText ? activeTabId : get(leadTabIdsAtom)[table.id])?.id
  },
  (get, set) => {
    const table = get(activeTabTableAtom)
    const leadTabId = get(leadTabIdAtom)
    if (!table || !leadTabId || get(leadTabIdsAtom)[table.id] === leadTabId) return
    set(leadTabIdsAtom, { ...get(leadTabIdsAtom), [table.id]: leadTabId })
  }
)

/** Where the reader is in a Bible Tab of the active group. */
const readPlace = (get: Getter, tabId: string | undefined): ReadingPlace | undefined => {
  const group = get(activeGroupAtom)
  const tab = group.tabs.find(candidate => candidate.id === tabId)
  if (!isBibleText(tab)) return undefined
  // Verses selected in a text linked to this one are still shown selected: they count as well.
  const selected = findSelectingText(group, tab.id)?.data
  return {
    book: tab.data.selectedBook.Numero,
    chapter: tab.data.selectedChapter,
    verse: tab.data.selectedVerse || 1,
    version:
      selected?.selectedVersesVersion ?? selected?.selectedVersion ?? tab.data.selectedVersion,
    selection: selected?.selectedVerses,
  }
}

/** The chapters the Bibles on screen show whole, by version: `43-6-LSG`. */
export const chaptersOnScreenAtom = selectAtom(
  atom(get => {
    if (!get(hasReaderColumnsAtom)) return []
    const visibleTabIds = get(visibleTabIdsAtom)
    return get(activeGroupAtom).tabs.flatMap(tab => {
      if (!visibleTabIds.includes(tab.id) || !isBibleText(tab)) return []
      if (getBibleContextDisplayMode(tab.data) !== 'fullChapter') return []
      const { selectedBook, selectedChapter, selectedVersion, parallelVersions } = tab.data
      return [selectedVersion, ...parallelVersions].map(
        version => `${selectedBook.Numero}-${selectedChapter}-${version}`
      )
    })
  }),
  chapters => chapters,
  shallowEqual
)

/** Where the reader is in the text that leads. */
export const leadPlaceAtom = selectAtom(
  atom(get => readPlace(get, get(leadTabIdAtom))),
  place => place,
  shallowEqual
)

/** Changes the active group, whose Tabs are the ones on screen. */
export const updateActiveGroupAtom = atom(
  null,
  (get, set, update: (group: TabGroup) => TabGroup) => {
    const group = get(activeGroupAtom)
    const next = update(group)
    if (next === group) return
    set(
      tabGroupsAtom,
      get(tabGroupsAtom).map(candidate =>
        candidate.id === group.id ? { ...next, updatedAt: Date.now() } : candidate
      )
    )
  }
)

/** What follows from the text being read. From another device, it stays what that one wrote. */
export const followInActiveGroupAtom = atom(
  null,
  (get, set, update: (group: TabGroup) => TabGroup) => {
    const group = get(activeGroupAtom)
    if (!isReceived(group)) {
      set(updateActiveGroupAtom, update)
      return
    }
    const next = update(group)
    if (next === group) return
    markReceived(next)
    set(
      tabGroupsAtom,
      get(tabGroupsAtom).map(candidate => (candidate.id === group.id ? next : candidate))
    )
  }
)

/** The texts whose selection counts: the one that leads, and those linked to it. */
const isReadWith = (group: TabGroup, tab: TabItem, leadTabId: string): tab is BibleTab =>
  tab.type === 'bible' && (tab.id === leadTabId || isLinkedBible(group, tab.id, leadTabId))

const deselectVerses = (group: TabGroup, leadTabId: string): TabGroup => ({
  ...group,
  tabs: group.tabs.map(tab =>
    isReadWith(group, tab, leadTabId) && hasSelectedVerses(tab)
      ? produce(tab, draft => {
          clearVerseSelection(draft.data)
        })
      : tab
  ),
})

/** Deselects the verses of the text that leads, which the Tabs beside it follow. */
export const deselectReadVersesAtom = atom(null, (get, set) => {
  const leadTabId = get(leadTabIdAtom)
  if (leadTabId) set(updateActiveGroupAtom, group => deselectVerses(group, leadTabId))
})

/** Goes to another verse from the commentaries: it is the one selected in the text they follow. */
export const showCommentaryVerseAtom = atom(
  null,
  (get, set, { tabId, verse }: { tabId: string; verse: string }) => {
    const leadTabId = get(leadTabIdAtom)
    set(updateActiveGroupAtom, group => {
      const texts =
        leadTabId && getTabChain(group, tabId) === 'on'
          ? group.tabs.filter(tab => isReadWith(group, tab, leadTabId))
          : []
      const text = texts.find(hasSelectedVerses) ?? texts.find(({ id }) => id === leadTabId)
      return {
        ...group,
        tabs: group.tabs.map(tab =>
          tab.id === tabId && tab.type === 'commentary'
            ? { ...tab, data: { ...tab.data, verse } }
            : tab.id === text?.id && tab.type === 'bible'
              ? { ...tab, data: { ...tab.data, selectedVerses: { [verse]: true as const } } }
              : tab
        ),
      }
    })
  }
)

/** Deselects the verses a commentary shows, and those of the text it follows. */
export const showCommentaryChapterAtom = atom(null, (get, set, tabId: string) => {
  const leadTabId = get(leadTabIdAtom)
  set(updateActiveGroupAtom, group => {
    const isChained = getTabChain(group, tabId) === 'on'
    const next = isChained && leadTabId ? deselectVerses(group, leadTabId) : group
    return {
      ...next,
      tabs: next.tabs.map(tab => {
        if (tab.id !== tabId) return tab
        if (tab.type === 'commentary') {
          const [book, chapter] = tab.data.verse.split('-').map(Number)
          const { version } = tab.data
          return { ...tab, data: { verse: `${book}-${chapter}-1`, verses: [], version } }
        }
        if (tab.type === 'commentary-resource') {
          const { projectionId, book, chapter } = tab.data
          return { ...tab, data: { projectionId, book, chapter } }
        }
        return tab
      }),
    }
  })
})

/** Brings Tabs forward among those that take turns in one place (`TabColumn.strip`). */
export const showTabsInStripAtom = atom(null, (get, set, tabIds: string[]) => {
  const activeTabId = get(activeTabIdAtom)
  const others = get(cachedTabIdsAtom).filter(id => id !== activeTabId && !tabIds.includes(id))
  set(cachedTabIdsAtom, [activeTabId, ...tabIds.filter(id => id !== activeTabId), ...others])
})

/** Lays a Tab beside one on screen, and selects it. */
export const placeTabBesideAtom = atom(
  null,
  (get, set, { ...placement }: { tabId: string; besideTabId: string; side: TabSide }) => {
    const leadTabId = get(leadTabIdAtom) ?? placement.besideTabId
    const place = readPlace(get, leadTabId)
    const former = get(tabGroupsAtom)
    const groups = placeTabBeside(former, placement)
    if (!groups) return false
    // Moved among the Tabs it was laid beside, it keeps the chain the reader left it.
    const isMoved = former.some(group =>
      findTabTable(group, placement.tabId)?.cols.some(({ tabs }) =>
        tabs.includes(placement.besideTabId)
      )
    )
    set(
      tabGroupsAtom,
      groups.map(group =>
        !isMoved && group.tabs.some(tab => tab.id === placement.tabId)
          ? linkPlacedTab(group, placement.tabId, leadTabId, place)
          : group
      )
    )
    set(showTabsInStripAtom, [placement.tabId])
    return true
  }
)

/** Adds a Tab after the active one and those beside it. The active one stays on screen. */
export const addTabBehindAtom = atom(null, (get, set, tab: TabItem) => {
  const table = get(activeTabTableAtom)
  const besideIds = table ? getTableTabIds(table) : [get(activeTabIdAtom)]
  set(updateActiveGroupAtom, group => {
    const at = group.tabs.findLastIndex(({ id }) => besideIds.includes(id)) + 1
    return { ...group, tabs: [...group.tabs.slice(0, at), tab, ...group.tabs.slice(at)] }
  })
})

/**
 * Sets a Tab aside to the right of those on screen, linked to the text when it can follow it.
 * `isBehind`: the reader goes on with the Tab they were in.
 */
export const keepTabAtom = atom(null, (get, set, tab: TabItem, isBehind = false) => {
  const activeTabId = get(activeTabIdAtom)
  set(addTabBehindAtom, tab)
  set(placeLastBesideAtom, tab.id)
  if (isBehind) set(selectTabAtom, activeTabId)
})

/** Brings an open Tab to the right of those on screen. */
export const placeLastBesideAtom = atom(null, (get, set, tabId: string) => {
  const table = get(activeTabTableAtom)
  const besideTabId = table ? getLaidColumns(table).at(-1)!.tabs.at(-1)! : get(activeTabIdAtom)
  return set(placeTabBesideAtom, { tabId, besideTabId, side: 'right' })
})

/**
 * Opens a new Tab to the right of one on screen, or of the last one: what is chosen in it takes its
 * place there.
 */
export const addNewTabBesideAtom = atom(null, (get, set, besideTabId?: string) => {
  const table = get(activeTabTableAtom)
  const tab: NewTab = {
    id: `new-${generateUUID()}`,
    title: i18n.t('tabs.new'),
    isRemovable: true,
    type: 'new',
    data: {},
  }
  const lastTabId = table ? getLaidColumns(table).at(-1)!.tabs.at(-1)! : get(activeTabIdAtom)
  set(enlargedTabIdAtom, null)
  set(addTabBehindAtom, tab)
  set(placeTabBesideAtom, { tabId: tab.id, besideTabId: besideTabId ?? lastTabId, side: 'right' })
})

/** Opens something in the place of a new Tab laid beside others, linked to the text they follow. */
export const fillNewTabAtom = atom(
  null,
  (get, set, { tabId, tab }: { tabId: string; tab: TabItem }) => {
    const leadTabId = get(leadTabIdAtom)
    const place = readPlace(get, leadTabId)
    set(updateActiveGroupAtom, group => {
      const filled = linkPlacedTab(
        {
          ...group,
          tabs: group.tabs.map(former =>
            former.id === tabId && former.type === 'new'
              ? { ...tab, id: tabId, isRemovable: former.isRemovable }
              : former
          ),
        },
        tabId,
        leadTabId,
        place
      )
      // Linked, commentaries open at once on the verses selected.
      if (!place || getTabChain(filled, tabId) !== 'on') return filled
      return {
        ...filled,
        tabs: filled.tabs.map(item =>
          item.id === tabId && followsVerses(item) ? showPlace(item, place) : item
        ),
      }
    })
  }
)

/** Brings a Tab of the group in the place of a new Tab laid beside others. */
export const takeNewTabPlaceAtom = atom(
  null,
  (get, set, { newTabId, tabId }: { newTabId: string; tabId: string }) => {
    const leadTabId = get(leadTabIdAtom)
    const place = readPlace(get, leadTabId)
    set(updateActiveGroupAtom, group =>
      linkPlacedTab(replaceTableTab(group, newTabId, tabId), tabId, leadTabId, place)
    )
  }
)

/** Brings back Tabs just closed, or taken off the screen, as they were in `before`. */
export const restoreTabsAtom = atom(
  null,
  (get, set, { before, tabIds }: { before: TabGroup; tabIds: string[] }) => {
    if (!get(tabGroupsAtom).some(group => group.id === before.id)) return
    set(tabGroupsAtom, groups =>
      groups.map(group =>
        group.id === before.id
          ? { ...restoreTabs(group, before, tabIds), updatedAt: Date.now() }
          : group
      )
    )
    set(activeGroupIdAtom, before.id)
    set(selectTabAtom, tabIds[0])
  }
)

/** Selects a Tab of the active group. */
export const selectTabAtom = atom(null, (get, set, tabId: string) => {
  const index = get(tabsAtom).findIndex(tab => tab.id === tabId)
  if (index >= 0) set(activeTabIndexAtom, index)
})

/** The lists left for one of their entries, by Tab, to be found again as they were. */
const leftListsAtom = atom<Record<string, TabItem>>({})

/** In a Tab that shows a list, puts what is chosen in it. */
export const chooseInListAtom = atom(null, (get, set, chosen: TabItem) => {
  const list = get(tabsAtom).find(({ id }) => id === chosen.id)
  if (!list) return
  set(leftListsAtom, lists => ({ ...lists, [list.id]: list }))
  set(updateActiveGroupAtom, group => ({
    ...group,
    tabs: group.tabs.map(tab => (tab.id === chosen.id ? chosen : tab)),
  }))
})

/** Goes back from an entry to its list, in the same Tab. */
export const showTabListAtom = atom(null, (get, set, tabId: string) => {
  const place = get(leadPlaceAtom)
  const left = get(leftListsAtom)[tabId]
  set(updateActiveGroupAtom, group => ({
    ...group,
    tabs: group.tabs.map(tab => {
      if (tab.id !== tabId) return tab
      const isFollowing = getTabChain(group, tabId) === 'on'
      const list = showList(tab, isFollowing ? place : undefined)
      // The commentaries go with the passage; any other list is as it was left.
      return left?.type === list.type && list.type !== 'commentary'
        ? ({ ...list, data: left.data } as TabItem)
        : list
    }),
  }))
})

/** Cuts the chain of a Tab, or lets it follow again. */
export const toggleTabChainAtom = atom(null, (get, set, tabId: string) => {
  const leadTabId = get(leadTabIdAtom)
  const place = get(leadPlaceAtom)
  set(updateActiveGroupAtom, group => toggleTabChain(group, tabId, leadTabId, place))
})

/**
 * The word last pressed in a text, marked in the texts laid beside it as well. `isFollowed`: a
 * Strong tab shows it.
 */
export const pressedWordAtom = atom<{
  tabIds: string[]
  selection: StrongSelection
  isFollowed: boolean
} | null>(null)

/** A word was pressed. `true` when a Strong tab on screen shows it: nothing more has to open. */
export const pressWordAtom = atom(
  null,
  (get, set, { selection, word }: { selection: StrongSelection; word?: StrongTab['data'] }) => {
    const table = get(activeTabTableAtom)
    const group = get(activeGroupAtom)
    const followed = table && word ? followWord(group, table.id, word) : null
    if (followed) {
      set(updateActiveGroupAtom, () => followed.group)
      set(showTabsInStripAtom, followed.tabIds)
    }
    const visibleTabIds = get(visibleTabIdsAtom)
    // Put away, or behind the text enlarged, a Strong tab goes to the word but shows nothing of it.
    const isFollowed =
      !!followed?.tabIds.some(tabId => visibleTabIds.includes(tabId)) ||
      group.tabs.some(
        tab =>
          tab.type === 'strong' &&
          visibleTabIds.includes(tab.id) &&
          !!word?.identityCode &&
          tab.data.identityCode === word.identityCode
      )
    set(pressedWordAtom, {
      tabIds: table ? getTableTabIds(table) : [get(activeTabIdAtom)],
      selection,
      isFollowed,
    })
    return isFollowed
  }
)

/** Where Tabs are read one at a time, the Strong tab that follows the text being read. */
export const followingStrongTabIdAtom = atom(get => {
  const table = get(keptTogetherAtom)
  const group = get(activeGroupAtom)
  return (
    table &&
    getTableTabIds(table).find(
      tabId =>
        getTabChain(group, tabId) === 'on' &&
        group.tabs.some(tab => tab.id === tabId && tab.type === 'strong')
    )
  )
})

/** On a phone: the linked Strong tab goes to the word pressed, behind the sheet that shows it. */
export const followWordBehindAtom = atom(null, (get, set, word: StrongTab['data']) => {
  const table = get(keptTogetherAtom)
  const followed = table && followWord(get(activeGroupAtom), table.id, word)
  if (!followed) return
  set(updateActiveGroupAtom, () => followed.group)
  // Kept at hand, its entry is ready when the reader goes to it.
  set(showTabsInStripAtom, followed.tabIds)
})

/** How many times each Bible text was brought to a verse: asked again, the same one is shown again. */
export const verseRequestsAtom = atom<Record<string, number>>({})

/** Brings a Bible text to one of its verses. */
export const showTextVerseAtom = atom(
  null,
  (_get, set, { tabId, verse }: { tabId: string; verse: number }) => {
    set(verseRequestsAtom, requests => ({ ...requests, [tabId]: (requests[tabId] ?? 0) + 1 }))
    set(updateActiveGroupAtom, group => ({
      ...group,
      tabs: group.tabs.map(tab =>
        tab.id === tabId && tab.type === 'bible'
          ? {
              ...tab,
              data: {
                ...tab.data,
                selectedVerse: verse,
                temp: { ...tab.data.temp, selectedVerse: verse },
              },
            }
          : tab
      ),
    }))
  }
)

export const separateTabAtom = atom(null, (get, set, tabId: string) =>
  set(tabGroupsAtom, separateTab(get(tabGroupsAtom), tabId))
)

/** Selects another Tab of the table than this one, about to leave: the text that leads, if any. */
const selectBesideAtom = atom(null, (get, set, tabId: string) => {
  const table = findTabTable(get(activeGroupAtom), tabId)
  if (!table) return
  const others = getTableTabIds(table).filter(id => id !== tabId)
  const visibleTabIds = get(visibleTabIdsAtom).filter(id => others.includes(id))
  const leadTabId = visibleTabIds.find(id => id === get(leadTabIdAtom))
  const nextTabId = leadTabId ?? visibleTabIds[0] ?? others[0]
  if (nextTabId) set(selectTabAtom, nextTabId)
})

/** Takes a Tab off the screen, away from those beside it, which stay there. It stays in the list. */
export const leaveTabTableAtom = atom(null, (get, set, tabId: string) => {
  if (get(activeTabIdAtom) === tabId) set(selectBesideAtom, tabId)
  set(separateTabAtom, tabId)
})

/** Lifts a Tab above the others in a window. One that is not on screen joins those that are. */
export const floatTabAtom = atom(null, (get, set, tabId: string) => {
  const reader = { width: get(readerWidthAtom), height: get(readerHeightAtom) }
  const column = get(tabColumnsAtom)?.find(candidate => candidate.tabId === tabId)
  const table = get(activeTabTableAtom)
  if (!table || !getTableTabIds(table).includes(tabId)) {
    const besideTabId = table ? getLaidColumns(table).at(-1)!.tabs.at(-1)! : get(activeTabIdAtom)
    if (!set(placeTabBesideAtom, { tabId, besideTabId, side: 'right' })) return
  }
  const frame = getFirstWindow(
    column && getColumnFrame(column, reader),
    get(tabWindowsAtom).map(tabWindow => tabWindow.frame),
    reader
  )
  set(updateActiveGroupAtom, group => floatTab(group, toTabFloat(tabId, frame, reader)))
  set(selectTabAtom, tabId)
})

/** Moves or resizes the window of a Tab. */
export const setTabWindowAtom = atom(
  null,
  (get, set, { tabId, frame }: { tabId: string; frame: TabFrame }) => {
    const reader = { width: get(readerWidthAtom), height: get(readerHeightAtom) }
    set(updateActiveGroupAtom, group => floatTab(group, toTabFloat(tabId, frame, reader)))
  }
)

/** Puts a Tab that floats back in its place among the columns. */
export const putTabBackAtom = atom(null, (_get, set, tabId: string) => {
  set(updateActiveGroupAtom, group => putTabBack(group, tabId))
  set(selectTabAtom, tabId)
})

/** Puts a Tab away: only its name shows, until it is pressed. The Tabs it follows go on. */
export const putTabAwayAtom = atom(null, (get, set, tabId: string) => {
  if (get(activeTabIdAtom) === tabId) set(selectBesideAtom, tabId)
  set(updateActiveGroupAtom, group => setTabSmall(group, tabId, true))
})

/** Shows a Tab again where it was before it was put away. */
export const bringTabBackAtom = atom(null, (_get, set, tabId: string) => {
  set(selectTabAtom, tabId)
  set(updateActiveGroupAtom, group => setTabSmall(group, tabId, false))
})

export const resizeTabTableAtom = atom(
  null,
  (get, set, { tableId, widths }: { tableId: string; widths: number[] }) =>
    set(tabGroupsAtom, resizeTabTable(get(tabGroupsAtom), tableId, widths))
)

/** The version of the active Bible tab, if a Bible tab is active: the version being read. */
export const activeBibleTabVersionAtom = atom<VersionCode | undefined>(get => {
  const tabsAtoms = get(tabsAtomsAtom)
  const activeTabIndex = get(activeTabIndexAtom)
  if (activeTabIndex < 0 || activeTabIndex >= tabsAtoms.length) return undefined
  const tab = get(tabsAtoms[activeTabIndex])
  return tab.type === 'bible' ? tab.data.selectedVersion : undefined
})

// Cached tab IDs (global cache shared across all groups)
// Uses stable tab.id instead of atom.toString()
// Storage atom - holds the actual cached tab IDs in memory
const cachedTabIdsStorageAtom = atom<string[]>([])

// Public atom - ensures active tab is always in cache
export const cachedTabIdsAtom = atom(
  get => {
    const storedCache = get(cachedTabIdsStorageAtom)
    const activeTabIndex = get(activeTabIndexAtom)
    const tabsAtoms = get(tabsAtomsAtom)

    // Return stored cache if no tabs or invalid index
    if (tabsAtoms.length === 0 || activeTabIndex < 0) {
      return storedCache
    }

    // Get active tab ID (with bounds check)
    const safeIndex = Math.min(activeTabIndex, tabsAtoms.length - 1)
    const activeTab = get(tabsAtoms[safeIndex])
    const activeTabId = activeTab.id

    // The active tab and those beside it: already in cache, return as-is
    const visibleTabIds = [
      activeTabId,
      ...get(visibleTabIdsAtom).filter(tabId => tabId !== activeTabId),
    ]
    if (visibleTabIds.every(tabId => storedCache.includes(tabId))) {
      return storedCache
    }

    // Add them to the front of the cache
    const table = get(sideBySideTabsAtom) ? get(activeTabTableAtom) : undefined
    return limitCache(
      [...visibleTabIds, ...storedCache.filter(tabId => !visibleTabIds.includes(tabId))],
      [...visibleTabIds, ...(table ? getTableTabIds(table) : [])]
    )
  },
  (get, set, value: string[]) => {
    set(cachedTabIdsStorageAtom, value)
  }
)

// ============================================================================
// UTILITY FUNCTIONS AND HOOKS
// ============================================================================

export const useIsCurrentTab = () => {
  const activeTabId = useAtomValue(activeTabIdAtom)

  return <T extends TabItem>(tabAtom: PrimitiveAtom<T>) => {
    const tab = getDefaultStore().get(tabAtom)
    return activeTabId === tab.id
  }
}

export const useFindTabIndex = (tabId: string) => {
  const tabsAtoms = useAtomValue(tabsAtomsAtom)

  return tabsAtoms.findIndex(tabAtom => {
    const tab = getDefaultStore().get(tabAtom)
    return tab.id === tabId
  })
}

export const checkTabType = <Type extends TabItem>(
  tab: TabItem | undefined,
  type: TabItem['type']
): tab is Type => {
  return tab?.type === type
}

// ============================================================================
// BIBLE TAB ACTIONS
// ============================================================================

export type BibleTabActions = ReturnType<typeof useBibleTabActions>

export const useBibleTabActions = (tabAtom: PrimitiveAtom<BibleTab>) => {
  const setBibleTab = useSetAtom(tabAtom)
  const routeNavigation = useBibleRouteNavigation()

  const setSelectedVersion = (selectedVersion: VersionCode) => {
    if (routeNavigation) return routeNavigation.changeVersion(selectedVersion)
    setBibleTab(
      produce(draft => {
        draft.data = selectBibleTabVersion(draft.data, selectedVersion)
      })
    )
  }

  /**
   * Switches the main version to an interlinear-capable Bible shown in interlinear at once. The
   * glosses keep the language chosen in the tab, or follow the language of the application.
   */
  const setSelectedVersionInInterlinear = (selectedVersion: VersionCode) => {
    if (routeNavigation) {
      // A public interlinear address names its gloss language
      const interlinearLocale = getDefaultStore().get(tabAtom).data.interlinearLocale
      return routeNavigation.changeVersion(selectedVersion, {
        interlinear: true,
        interlinearLocale: interlinearLocale ?? getAppResourceLanguage(),
      })
    }
    setBibleTab(
      produce(draft => {
        draft.data = selectBibleTabVersion(draft.data, selectedVersion)
        setBibleColumnTextModes(draft.data, 0, { interlinearMode: 'interlinear' })
      })
    )
  }

  /** Column 0 is the main version, n the n-th parallel version. */
  const setStrongMode = (strongMode: StrongMode, column: BibleTextModeColumn = 0) => {
    if (column === 0 && routeNavigation) return routeNavigation.changeStrongMode(strongMode)
    setBibleTab(
      produce(draft => {
        setBibleColumnTextModes(draft.data, column, { strongMode })
      })
    )
  }

  const setInterlinearMode = (
    interlinearMode: InterlinearMode,
    interlinearLocale?: ResourceLanguage,
    column: BibleTextModeColumn = 0
  ) => {
    if (
      column === 0 &&
      routeNavigation?.changeInterlinearMode?.(interlinearMode, interlinearLocale)
    ) {
      return
    }
    setBibleTab(
      produce(draft => {
        setBibleColumnTextModes(draft.data, column, { interlinearMode, interlinearLocale })
      })
    )
  }

  const setSelectedBook = (selectedBook: Book) =>
    setBibleTab(
      produce(draft => {
        draft.data.selectedBook = selectedBook
        delete draft.data.bookIntro
      })
    )

  const setSelectedChapter = (selectedChapter: number) =>
    setBibleTab(
      produce(draft => {
        draft.data.selectedChapter = selectedChapter
        delete draft.data.bookIntro
      })
    )

  const setSelectedVerse = (selectedVerse: number) =>
    setBibleTab(
      produce(draft => {
        draft.data.selectedVerse = selectedVerse
      })
    )

  const addParallelVersion = () => {
    const store = getDefaultStore()
    const currentTab = store.get(tabAtom)
    const currentParallelVersions = currentTab.data.parallelVersions

    setBibleTab(
      produce(draft => {
        if (currentParallelVersions.length === 0) {
          // Entering parallel mode - restore saved versions, without their modes
          const savedVersions = store.get(savedParallelVersionsAtom)
          draft.data.parallelVersions =
            savedVersions.length > 0 ? [...savedVersions] : [getDefaultBibleVersion(getLanguage())]
          draft.data.parallelTextModes = draft.data.parallelVersions.map(getHiddenColumnTextModes)
        } else {
          // Already in parallel mode - add a version
          const version = getDefaultBibleVersion(getLanguage())
          resetParallelColumnTextModes(draft.data, draft.data.parallelVersions.length, version)
          draft.data.parallelVersions.push(version)
        }
      })
    )

    // Save updated versions
    const updatedTab = store.get(tabAtom)
    if (updatedTab.data.parallelVersions.length > 0) {
      store.set(savedParallelVersionsAtom, updatedTab.data.parallelVersions)
    }
  }

  const setParallelVersion = (version: VersionCode, index: number) => {
    setBibleTab(
      produce(draft => {
        setParallelColumnVersion(draft.data, index, version)
      })
    )

    // Save updated versions
    const store = getDefaultStore()
    store.set(savedParallelVersionsAtom, store.get(tabAtom).data.parallelVersions)
  }

  const removeParallelVersion = (index: number) => {
    setBibleTab(
      produce(draft => {
        const parallelTextModes = materializeParallelTextModes(draft.data).parallelTextModes ?? []
        draft.data.parallelTextModes = parallelTextModes.filter((_, i) => i !== index)
        draft.data.parallelVersions = draft.data.parallelVersions.filter((_, i) => i !== index)
      })
    )

    // Save updated versions
    const store = getDefaultStore()
    store.set(savedParallelVersionsAtom, store.get(tabAtom).data.parallelVersions)
  }

  const removeAllParallelVersions = () =>
    setBibleTab(
      produce(draft => {
        draft.data.parallelVersions = []
        draft.data.parallelTextModes = []
      })
    )

  const setTempSelectedBook = (selectedBook: Book) =>
    setBibleTab(
      produce(draft => {
        draft.data.temp.selectedBook = selectedBook
      })
    )

  const setTempSelectedChapter = (selectedChapter: number) =>
    setBibleTab(
      produce(draft => {
        draft.data.temp.selectedChapter = selectedChapter
        delete draft.data.temp.bookIntro
      })
    )

  /** The book selector chose the introduction of the book it shows (ADR-0121). */
  const setTempSelectedBookIntro = () =>
    setBibleTab(
      produce(draft => {
        draft.data.temp.selectedChapter = 1
        draft.data.temp.selectedVerse = 1
        draft.data.temp.bookIntro = true
      })
    )

  const setTempSelectedVerse = (selectedVerse: number) =>
    setBibleTab(
      produce(draft => {
        draft.data.temp.selectedVerse = selectedVerse
      })
    )

  const resetTempSelected = () =>
    setBibleTab(
      produce(draft => {
        draft.data.temp.selectedBook = draft.data.selectedBook
        draft.data.temp.selectedChapter = draft.data.selectedChapter
        draft.data.temp.selectedVerse = draft.data.selectedVerse
        // A flag an older build left on another chapter is no introduction.
        if (isBookIntroduction(draft.data)) draft.data.temp.bookIntro = true
        else delete draft.data.temp.bookIntro
      })
    )

  const validateTempSelected = () => {
    if (routeNavigation) {
      const current = getDefaultStore().get(tabAtom).data.temp
      return current.bookIntro
        ? routeNavigation.openChapter(current.selectedBook, current.selectedChapter, {
            bookIntro: true,
          })
        : routeNavigation.openChapter(current.selectedBook, current.selectedChapter)
    }
    setBibleTab(
      produce(draft => {
        draft.data.selectedBook = draft.data.temp.selectedBook
        draft.data.selectedChapter = draft.data.temp.selectedChapter
        draft.data.selectedVerse = draft.data.temp.selectedVerse
        if (draft.data.temp.bookIntro) draft.data.bookIntro = true
        else delete draft.data.bookIntro
        Object.assign(draft.data, chapterReading)
      })
    )
  }

  const toggleSelectionMode = () =>
    setBibleTab(
      produce(draft => {
        draft.data.selectionMode = draft.data.selectionMode === 'grid' ? 'list' : 'grid'
      })
    )

  // Without a version, a selection action keeps the version the selection is in.
  const selectAllVerses = (ids: VerseIds, version?: VersionCode) => {
    setBibleTab(
      produce(draft => {
        draft.data.selectedVerses = ids
        if (version) setSelectedVersesVersion(draft.data, version)
      })
    )
  }

  const addSelectedVerse = (id: string, version?: VersionCode) => {
    setBibleTab(
      produce(draft => {
        selectVerse(draft.data, id, version)
      })
    )
  }

  const removeSelectedVerse = (id: string) => {
    setBibleTab(
      produce(draft => {
        unselectVerse(draft.data, id)
      })
    )
  }

  const selectSelectedVerse = (id: string, version?: VersionCode) => {
    setBibleTab(
      produce(draft => {
        draft.data.selectedVerses = {
          [id]: true,
        }
        if (version) setSelectedVersesVersion(draft.data, version)
      })
    )
  }

  const setTitle = (title: string) => {
    setBibleTab(
      produce(draft => {
        draft.title = title
      })
    )
  }

  const clearSelectedVerses = () => {
    setBibleTab(
      produce(draft => {
        clearVerseSelection(draft.data)
      })
    )
  }

  const expandContext = () => {
    setBibleTab(
      produce(draft => {
        draft.data.contextDisplayMode = 'fullChapter'
        // The chapter opens on the passage the reader was studying.
        const firstFocusVerse = Math.min(...(draft.data.focusVerses ?? []).map(Number))
        if (Number.isFinite(firstFocusVerse)) draft.data.selectedVerse = firstFocusVerse
      })
    )
  }

  const collapseContext = () => {
    setBibleTab(
      produce(draft => {
        draft.data.contextDisplayMode = 'focused'
      })
    )
  }

  const pinSelectedVerses = () => {
    setBibleTab(
      produce(draft => {
        const selectedKeys = Object.keys(draft.data.selectedVerses)
        if (selectedKeys.length === 0) return

        // Extract verse numbers from keys (format: "book-chapter-verse")
        const verseNumbers = selectedKeys.map(key => key.split('-')[2]).map(Number)
        draft.data.focusVerses = verseNumbers
        draft.data.contextDisplayMode = 'focused'
        draft.data.selectedVerses = {}
        delete draft.data.selectedVersesVersion
      })
    )
  }

  // Words studied from annotation mode: their verses, which no verse selection holds
  const pinVerses = (verseNumbers: number[]) => {
    if (verseNumbers.length === 0) return
    setBibleTab(
      produce(draft => {
        draft.data.focusVerses = verseNumbers
        draft.data.contextDisplayMode = 'focused'
        draft.data.selectedVerses = {}
        delete draft.data.selectedVersesVersion
      })
    )
  }

  const clearFocusVerses = () => {
    if (routeNavigation) {
      const current = getDefaultStore().get(tabAtom).data
      return routeNavigation.replaceWithChapter(current.selectedBook, current.selectedChapter)
    }
    setBibleTab(
      produce(draft => {
        draft.data.focusVerses = undefined
        draft.data.contextDisplayMode = 'fullChapter'
        draft.data.selectedVerses = {}
        delete draft.data.selectedVersesVersion
      })
    )
  }

  const exitPlanMode = () =>
    setBibleTab(
      produce(draft => {
        draft.data.planPassage = undefined
        draft.data.focusVerses = undefined
        draft.data.contextDisplayMode = 'fullChapter'
        draft.data.selectedVerses = {}
        delete draft.data.selectedVersesVersion
      })
    )

  const goToAdjacentChapter = (
    direction: 'previous' | 'next',
    coverage?: BibleVersionCoverage,
    options?: { bookIntroductions?: boolean }
  ) => {
    if (routeNavigation) {
      const target = getAdjacentChapter(
        getDefaultStore().get(tabAtom).data,
        direction,
        coverage,
        options
      )
      if (target?.bookIntro)
        routeNavigation.openChapter(target.book, target.chapter, { bookIntro: true })
      else if (target) routeNavigation.openChapter(target.book, target.chapter)
      return
    }
    setBibleTab(
      produce(draft => {
        const target = getAdjacentChapter(draft.data, direction, coverage, options)
        if (target) openAdjacentChapter(draft.data, target)
      })
    )
  }

  const goToPrevChapter = (
    coverage?: BibleVersionCoverage,
    options?: { bookIntroductions?: boolean }
  ) => goToAdjacentChapter('previous', coverage, options)

  const goToNextChapter = (
    coverage?: BibleVersionCoverage,
    options?: { bookIntroductions?: boolean }
  ) => goToAdjacentChapter('next', coverage, options)

  const goToChapter = ({ book, chapter }: { book: Book; chapter: number }) => {
    if (routeNavigation) return routeNavigation.openChapter(book, chapter)
    setBibleTab(
      produce(draft => {
        draft.data.selectedBook = book
        draft.data.selectedChapter = chapter
        draft.data.selectedVerse = 1
        delete draft.data.bookIntro
        draft.data.temp = {
          selectedBook: book,
          selectedChapter: 1,
          selectedVerse: 1,
        }
      })
    )
  }

  const setAllAndValidateSelected = (selected: {
    book: Book
    chapter: number
    verse: number
    version: VersionCode
  }) => {
    setBibleTab(
      produce(draft => {
        draft.data.temp = {
          selectedBook: selected.book,
          selectedChapter: selected.chapter,
          selectedVerse: selected.verse,
        }
        draft.data = selectBibleTabVersion(draft.data, selected.version)
        draft.data.selectedBook = selected.book
        draft.data.selectedChapter = selected.chapter
        draft.data.selectedVerse = selected.verse
        delete draft.data.bookIntro
      })
    )
  }

  return {
    setSelectedVersion,
    setSelectedVersionInInterlinear,
    setStrongMode,
    setInterlinearMode,
    setSelectedBook,
    setSelectedChapter,
    setSelectedVerse,

    addParallelVersion,
    removeParallelVersion,
    removeAllParallelVersions,
    setParallelVersion,

    setTempSelectedBook,
    setTempSelectedChapter,
    setTempSelectedBookIntro,
    setTempSelectedVerse,
    resetTempSelected,
    validateTempSelected,

    toggleSelectionMode,

    selectAllVerses,
    addSelectedVerse,
    removeSelectedVerse,
    clearSelectedVerses,
    selectSelectedVerse,
    expandContext,
    collapseContext,
    pinSelectedVerses,
    pinVerses,
    clearFocusVerses,
    exitPlanMode,

    goToNextChapter,
    goToPrevChapter,
    goToChapter,

    setAllAndValidateSelected,
    setTitle,
  }
}

// ============================================================================
// TAB GROUP ACTIONS
// ============================================================================

/**
 * Close all tabs in the specified group, defaulting to the current group
 */
export const closeAllTabsAtom = atom(null, (get, set, groupId?: string) => {
  const groups = get(tabGroupsAtom)
  const activeId = get(activeGroupIdAtom)
  const targetId = groupId ?? activeId

  set(
    tabGroupsAtom,
    groups.map(g =>
      g.id === targetId
        ? {
            ...g,
            tabs: [],
            activeTabIndex: 0,
            ...(g.tables && { tables: [] }),
            updatedAt: Date.now(),
          }
        : g
    )
  )
  if (targetId === activeId) set(cachedTabIdsAtom, [])
})

// ============================================================================
// APP SWITCHER MODE
// ============================================================================

export type AppSwitcherMode = 'list' | 'view'
export const appSwitcherModeAtom = atom<AppSwitcherMode>('view')

/**
 * Active Bible tab ID - returns the active tab's ID only if it's a Bible tab,
 * null otherwise. Used by SharedBibleDOM to know where to teleport.
 */
export const activeBibleTabIdAtom = atom<string | null>(get => {
  const activeId = get(activeTabIdAtom)
  const tabsAtoms = get(tabsAtomsAtom)
  const activeTabIndex = get(activeTabIndexAtom)

  if (activeTabIndex < 0 || activeTabIndex >= tabsAtoms.length) {
    return null
  }

  const activeTab = get(tabsAtoms[activeTabIndex])
  return activeTab.type === 'bible' ? activeId : null
})

export type BibleDOMHostLayout = {
  width: number
  height: number
}

export const bibleDOMHostLayoutsAtom = atom<Record<string, BibleDOMHostLayout>>({})

/**
 * Props for the shared BibleDOMWrapper instance.
 * Updated by the active BibleViewer via useLayoutEffect.
 * Uses shallowEqual to skip redundant updates that would cause render loops.
 */
const _sharedBibleDOMPropsBase = atom<WebViewProps | null>(null)

export const sharedBibleDOMPropsAtom = atom(
  get => get(_sharedBibleDOMPropsBase),
  (get, set, newProps: WebViewProps | null) => {
    const current = get(_sharedBibleDOMPropsBase)
    if (!shallowEqual(current, newProps)) {
      set(_sharedBibleDOMPropsBase, newProps)
    }
  }
)
