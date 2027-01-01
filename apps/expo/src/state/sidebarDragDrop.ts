import type { TabGroup } from './tabs'
import { assignTabGroupOrder } from './tabWorkspace'
import { findTabTable, followSidebarMove, pruneTabTables } from './tabTables'

export type SidebarDrag =
  /** `tabIds`: every Tab of the row, when several stand side by side in it. */
  | { kind: 'tab'; groupId: string; tabId: string; tabIds?: string[] }
  | { kind: 'group'; groupId: string }
export type SidebarDrop = { groupId: string; tabId?: string; edge: 'before' | 'after' | 'inside' }

export function applySidebarDrop(
  groups: TabGroup[],
  activeGroupId: string,
  drag: SidebarDrag,
  target: SidebarDrop,
  now = Date.now()
) {
  const source = groups.find(group => group.id === drag.groupId)
  const destination = groups.find(group => group.id === target.groupId)
  if (!source || !destination) return null
  if (drag.kind === 'group') {
    if (source.isDefault || destination.isDefault || source.id === destination.id) return null
    const next = groups.filter(group => group.id !== source.id)
    const index =
      next.findIndex(group => group.id === destination.id) + (target.edge === 'after' ? 1 : 0)
    next.splice(index, 0, source)
    return { groups: assignTabGroupOrder(next, now), activeGroupId }
  }
  const movedIds = drag.tabIds ?? [drag.tabId]
  const moved = source.tabs.filter(tab => movedIds.includes(tab.id))
  if (!moved.length || (target.tabId && movedIds.includes(target.tabId))) return null
  const destinationTabs = destination.tabs.filter(tab => !movedIds.includes(tab.id))
  const targetIndex = target.tabId
    ? destinationTabs.findIndex(tab => tab.id === target.tabId)
    : destinationTabs.length
  if (targetIndex < 0) return null
  const insertionIndex = targetIndex + (target.tabId && target.edge === 'after' ? 1 : 0)
  destinationTabs.splice(insertionIndex, 0, ...moved)
  const activeTabId = source.tabs[source.activeTabIndex]?.id
  const movingActiveTab = source.id === activeGroupId && movedIds.includes(activeTabId)
  // A whole row takes along the way its Tabs are laid.
  const movedTable =
    drag.tabIds && source.id !== destination.id ? findTabTable(source, drag.tabId) : undefined
  const next = groups.map(group => {
    if (group.id !== source.id && group.id !== destination.id) return group
    const tabs =
      group.id === destination.id
        ? destinationTabs
        : group.tabs.filter(tab => !movedIds.includes(tab.id))
    const selectedId =
      group.id === destination.id && movingActiveTab
        ? activeTabId
        : group.tabs[group.activeTabIndex]?.id
    const selectedIndex = tabs.findIndex(tab => tab.id === selectedId)
    const movedGroup = {
      ...group,
      tabs,
      ...(movedTable &&
        group.id === destination.id && { tables: [...(group.tables ?? []), movedTable] }),
      activeTabIndex:
        selectedIndex >= 0
          ? selectedIndex
          : Math.max(0, Math.min(group.activeTabIndex, tabs.length - 1)),
      updatedAt: now,
    }
    if (!movedGroup.tables) return movedGroup
    return drag.tabIds ? pruneTabTables(movedGroup) : followSidebarMove(movedGroup, drag.tabId)
  })
  return { groups: next, activeGroupId: movingActiveTab ? destination.id : activeGroupId }
}
