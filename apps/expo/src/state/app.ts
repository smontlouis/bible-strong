import { atom } from 'jotai/vanilla'
import { Tag, VerseIds } from '~common/types'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import {
  addHistoryItem,
  HistoryItem,
  HistoryItemInput,
  migrateHistoryItems,
  removeHistoryItem,
} from '~features/history/historyModel'
import { clearVisits, recordVisit, removeVisits, startVisitLog } from '~features/history/visitLog'
import {
  tabGroupsAtom,
  activeGroupIdAtom,
  cachedTabIdsAtom,
  createDefaultGroup,
  DEFAULT_GROUP_ID,
  appSwitcherModeAtom,
} from './tabs'
import { entitiesArray } from '~redux/modules/user/tags'
import { storage } from '~helpers/storage'
import { READING_PROGRESS_STORAGE_KEY } from '~features/reading-journal/readingDetection'

export interface Diff {
  added?: Record<string, unknown>
  updated?: unknown
  deleted?: unknown
}

export const isFullScreenBibleAtom = atom(false)
export const isBibleOverlayOpenAtom = atom(false)

export const IAPInitializedAtom = atom(false)

export type UnifiedTagsModalProps =
  | {
      mode: 'filter'
      selectedTag?: Tag
      onSelect: (tag?: Tag) => void
      title?: string
    }
  | {
      mode: 'select'
      entity: (typeof entitiesArray)[number]
      id?: string
      ids?: VerseIds
      title?: string
    }
  | false

export const unifiedTagsModalAtom = atom<UnifiedTagsModalProps>(false)

export type ColorPickerModalProps =
  | {
      selectedColor?: string
      onSelectColor?: (colorId: string) => void // If present = selection mode
    }
  | false

export const colorPickerModalAtom = atom<ColorPickerModalProps>(false)

export type ColorChangeModalProps =
  | {
      selectedColor?: string
      onSelectColor: (colorId: string) => void
    }
  | false

export const colorChangeModalAtom = atom<ColorChangeModalProps>(false)

// Atom to trigger animation state reset in AppSwitcherProvider
export const resetTabAnimationTriggerAtom = atom(0)

// Signal atom — incremented after Bible migration completes,
// so that all mounted BibleViewer instances reload verses from SQLite.
export const bibleDataRefreshSignalAtom = atom(0)

// Signal atom — incremented to force the shared Android WebView to remount
// after first-run resource installation.
export const bibleDomRemountSignalAtom = atom(0)

export type { HistoryItem } from '~features/history/historyModel'

export const historyBaseAtom = atomWithAsyncStorage<HistoryItem[]>('history', [], {
  migrate: migrateHistoryItems,
})

/** Changes with the visits kept by day (`visitLog.ts`), which are read straight from storage. */
export const historyVisitsRevisionAtom = atom(0)

export const historyAtom = atom(
  get => get(historyBaseAtom),
  (get, set, newItem: HistoryItemInput) => {
    const history = get(historyBaseAtom)
    // Before the visit moves its entry: the log starts with the days the History still knows.
    startVisitLog(history)
    recordVisit(newItem)
    set(historyVisitsRevisionAtom, get(historyVisitsRevisionAtom) + 1)
    set(historyBaseAtom, addHistoryItem(history, newItem))
  }
)

export const removeHistoryItemAtom = atom(null, (get, set, id: string) => {
  const history = get(historyBaseAtom)
  const removed = history.find(item => item.id === id)
  if (removed) {
    startVisitLog(history)
    removeVisits(removed)
    set(historyVisitsRevisionAtom, get(historyVisitsRevisionAtom) + 1)
  }
  set(historyBaseAtom, removeHistoryItem(history, id))
})

export const deleteHistoryAtom = atom(null, (get, set) => {
  clearVisits()
  set(historyVisitsRevisionAtom, get(historyVisitsRevisionAtom) + 1)
  set(historyBaseAtom, [])
})

export const resetUserAtomsAtom = atom(null, (get, set) => {
  // Reset to a single default group with one Bible tab
  set(tabGroupsAtom, [createDefaultGroup()])
  set(activeGroupIdAtom, DEFAULT_GROUP_ID)
  set(cachedTabIdsAtom, [])
  set(deleteHistoryAtom)
  // The progress towards chapters not read yet goes with the account's journal (ADR-0128).
  storage.remove(READING_PROGRESS_STORAGE_KEY)

  // Reset app switcher mode to view (first tab expanded)
  set(appSwitcherModeAtom, 'view')

  // Trigger animation reset in AppSwitcherProvider
  set(resetTabAnimationTriggerAtom, get(resetTabAnimationTriggerAtom) + 1)
})
