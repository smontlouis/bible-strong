import { BibleTab, TabGroup, TabItem } from '~state/tabs'
import { pruneTabTables } from '~state/tabTables'
import { withoutTabPreview } from '~state/tabPreview'
import {
  compareTabGroupOrder,
  resolveLocalActiveTabIndex,
  withLocalTabState,
} from '~state/tabWorkspace'
import {
  writeToSubcollection,
  deleteFromSubcollection,
  fetchSubcollection,
  subscribeToSubcollection,
  SubcollectionChangeCallback,
} from './firestoreSubcollections'
import { storage } from './storage'
import { materializeParallelTextModes } from './bibleColumnTextModes'
import type { FirestoreSyncIntent, SerializableDocument } from './firestoreSyncOutbox'

const MIGRATION_KEY = 'tabGroups_migratedToFirestore'

// ============================================================================
// TYPES
// ============================================================================

/**
 * TabGroup structure for Firestore.
 *
 * `activeTabIndex` is intentionally local-only so each device can keep its own
 * active tab inside a synced group.
 */
export interface FirestoreTabGroup extends Omit<TabGroup, 'tabs' | 'activeTabIndex'> {
  tabs: FirestoreTabItem[]
}

/**
 * TabItem structure for Firestore (without previewUri)
 */
type FirestoreTabItem = Omit<TabItem, 'previewUri'>

// ============================================================================
// TRANSFORM FUNCTIONS
// ============================================================================

/**
 * Recursively remove undefined values from an object
 * Firestore doesn't support undefined values
 */
function removeUndefined<T>(obj: T): T {
  if (obj === null || obj === undefined) {
    return obj
  }

  if (Array.isArray(obj)) {
    return obj.map(item => removeUndefined(item)) as T
  }

  if (typeof obj === 'object') {
    const cleaned: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = removeUndefined(value)
      }
    }
    return cleaned as T
  }

  return obj
}

/**
 * Strip local-only fields from tab groups for Firestore storage
 * previewUri points to a file on this device (the legacy inline base64Preview goes too)
 * activeTabIndex is per-device UI state
 * Also removes all undefined values (Firestore doesn't support them)
 */
export function prepareTabGroupForSync(
  group: TabGroup,
  options?: { updatedAt?: number }
): FirestoreTabGroup {
  const { activeTabIndex, ...groupWithoutLocalState } = group
  const prepared = {
    ...groupWithoutLocalState,
    isCollapsed: group.isDefault ? false : (group.isCollapsed ?? false),
    updatedAt: options?.updatedAt ?? group.updatedAt,
    tabs: group.tabs.map(tab => {
      const tabWithoutPreview = withoutTabPreview(tab)

      if (tabWithoutPreview.type === 'bible') {
        const { selectedVersesVersion: _selectionVersion, ...data } = tabWithoutPreview.data
        return {
          ...tabWithoutPreview,
          data: {
            ...data,
            selectedVerses: {},
          },
        } as FirestoreTabItem
      }

      return tabWithoutPreview as FirestoreTabItem
    }),
  }

  return removeUndefined(prepared)
}

export const createTabGroupsSyncIntent = (
  newGroups: TabGroup[],
  oldGroups: TabGroup[]
): FirestoreSyncIntent => {
  const newIds = new Set(newGroups.map(group => group.id))
  const set = Object.fromEntries(
    newGroups
      .filter(group => {
        const oldGroup = oldGroups.find(candidate => candidate.id === group.id)
        return (
          !oldGroup ||
          JSON.stringify(prepareTabGroupForSync(group)) !==
            JSON.stringify(prepareTabGroupForSync(oldGroup))
        )
      })
      .map(group => [group.id, prepareTabGroupForSync(group) as unknown as SerializableDocument])
  )

  return {
    kind: 'subcollection',
    collection: 'tabGroups',
    set,
    delete: oldGroups.filter(group => !newIds.has(group.id)).map(group => group.id),
  }
}

/**
 * A Book introduction stands on the first chapter of its book (ADR-0121). An application older
 * than introductions changes chapter without clearing the flag, and syncs the whole data: a Tab it
 * moved to another chapter loses the flag here.
 */
export const withoutStaleBookIntro = (data: BibleTab['data']): BibleTab['data'] => {
  const staleData = data.bookIntro !== undefined && data.selectedChapter !== 1
  const staleTemp = data.temp?.bookIntro !== undefined && data.temp.selectedChapter !== 1
  if (!staleData && !staleTemp) return data
  const { bookIntro: _bookIntro, ...rest } = data
  const kept = staleData ? rest : data
  if (!staleTemp) return kept
  const { bookIntro: _tempBookIntro, ...temp } = data.temp
  return { ...kept, temp }
}

/**
 * Transform Firestore data back to local TabGroup format
 * Preserves local-only state if available
 */
export function hydrateTabGroup(
  firestoreGroup: FirestoreTabGroup,
  localGroup?: TabGroup
): TabGroup {
  const tabs = firestoreGroup.tabs.map(remoteTab => {
    // A tab written by an application older than per-column modes keeps what its columns showed.
    const firestoreTab =
      remoteTab.type === 'bible'
        ? {
            ...remoteTab,
            data: withoutStaleBookIntro(
              materializeParallelTextModes(remoteTab.data as BibleTab['data'])
            ),
          }
        : remoteTab
    // Preserve state that is intentionally local-only and therefore absent
    // from (or cleared in) the Firestore representation.
    const localTab = localGroup?.tabs.find(t => t.id === firestoreTab.id)
    // A preview is a file of this device: never one from Firestore, nor an older inline one.
    return withLocalTabState(withoutTabPreview(firestoreTab) as TabItem, localTab)
  })

  // An application that does not know tables may have closed one of their Tabs.
  return pruneTabTables({
    ...firestoreGroup,
    isCollapsed: firestoreGroup.isDefault
      ? false
      : (firestoreGroup.isCollapsed ?? localGroup?.isCollapsed),
    tabs,
    activeTabIndex: resolveLocalActiveTabIndex(firestoreGroup.tabs, localGroup),
  })
}

// ============================================================================
// FIRESTORE OPERATIONS
// ============================================================================

/**
 * Sync a single tab group to Firestore
 */
export async function syncTabGroupToFirestore(userId: string, group: TabGroup): Promise<void> {
  const data = prepareTabGroupForSync(group, { updatedAt: Date.now() })
  await writeToSubcollection(userId, 'tabGroups', group.id, data)
}

/**
 * Delete a tab group from Firestore
 */
export async function deleteTabGroupFromFirestore(userId: string, groupId: string): Promise<void> {
  await deleteFromSubcollection(userId, 'tabGroups', groupId)
  console.log(`[TabGroupsSync] Deleted group ${groupId} from Firestore`)
}

/**
 * Fetch all tab groups from Firestore
 * Uses cache-first mode (onSnapshot) for instant response without blocking on network.
 *
 * @see https://github.com/invertase/react-native-firebase/issues/7610
 */
export async function fetchTabGroupsFromFirestore(userId: string): Promise<TabGroup[]> {
  const data = await fetchSubcollection(userId, 'tabGroups')

  if (!data || Object.keys(data).length === 0) {
    console.log('[TabGroupsSync] No groups found in Firestore')
    return []
  }

  const groups: TabGroup[] = Object.values(data).map(g => hydrateTabGroup(g as FirestoreTabGroup))

  // Restore shared positions, falling back to creation order for legacy groups.
  groups.sort(compareTabGroupOrder)

  console.log(`[TabGroupsSync] Fetched ${groups.length} groups from Firestore`)
  return groups
}

/**
 * Subscribe to tab groups changes from Firestore
 */
export function subscribeToTabGroupsFirestore(
  userId: string,
  onChange: SubcollectionChangeCallback
): () => void {
  return subscribeToSubcollection(userId, 'tabGroups', onChange, undefined, {
    includeMetadataChanges: true,
  })
}

// ============================================================================
// MERGE / CONFLICT RESOLUTION
// ============================================================================

/**
 * Merge remote groups with local groups
 * Strategy: last-write-wins based on updatedAt
 * Preserves local previewUri values
 */
export function mergeTabGroups(localGroups: TabGroup[], remoteGroups: TabGroup[]): TabGroup[] {
  const merged: TabGroup[] = []
  const localById = new Map(localGroups.map(g => [g.id, g]))
  const remoteById = new Map(remoteGroups.map(g => [g.id, g]))

  // All unique IDs
  const allIds = new Set([...localById.keys(), ...remoteById.keys()])

  for (const id of allIds) {
    const local = localById.get(id)
    const remote = remoteById.get(id)

    if (!remote) {
      // Local only - keep it (will be synced to Firestore)
      if (local) {
        merged.push(local)
      }
    } else if (!local) {
      // Remote only - add it
      merged.push(remote)
    } else {
      // Both exist - last-write-wins based on updatedAt
      const remoteUpdatedAt = remote.updatedAt || remote.createdAt || 0
      const localUpdatedAt = local.updatedAt || local.createdAt || 0

      if (remoteUpdatedAt > localUpdatedAt) {
        // Remote wins, but preserve local previews
        merged.push(hydrateTabGroup(remote as FirestoreTabGroup, local))
      } else {
        // Local wins
        merged.push(local)
      }
    }
  }

  // Use the same persisted order for cached and live snapshots.
  return merged.sort(compareTabGroupOrder)
}

/**
 * Reconcile a live Firestore snapshot with device-local tab groups.
 *
 * Cache-only snapshots are bootstrap data, not proof that a local group was
 * deleted remotely. They must therefore be merged non-destructively. Once a
 * snapshot is confirmed by the server, only explicit removed document IDs
 * may delete local state. Absence from a snapshot is not proof that an
 * established local group was deleted remotely.
 */
export function reconcileTabGroupsSnapshot({
  localGroups,
  remoteGroups,
  removedIds,
  fromCache,
}: {
  localGroups: TabGroup[]
  remoteGroups: TabGroup[]
  removedIds: string[]
  fromCache: boolean
}): TabGroup[] {
  if (fromCache) {
    return mergeTabGroups(localGroups, remoteGroups)
  }

  const removedIdSet = new Set(removedIds)
  const localWithoutDeleted = localGroups.filter(group => !removedIdSet.has(group.id))
  const remoteIds = new Set(remoteGroups.map(group => group.id))
  const finalGroups = [...remoteGroups]

  for (const localGroup of localWithoutDeleted) {
    if (!remoteIds.has(localGroup.id)) {
      finalGroups.push(localGroup)
    }
  }

  return finalGroups.sort(compareTabGroupOrder)
}

// ============================================================================
// MIGRATION
// ============================================================================

/**
 * Check if tab groups have been migrated to Firestore
 */
export function hasTabGroupsMigrated(): boolean {
  return storage.getBoolean(MIGRATION_KEY) ?? false
}

/**
 * Mark tab groups as migrated to Firestore
 */
export function setTabGroupsMigrated(): void {
  storage.set(MIGRATION_KEY, true)
}

/**
 * Reset migration flag (for testing or after logout)
 */
export function resetTabGroupsMigration(): void {
  storage.remove(MIGRATION_KEY)
}
