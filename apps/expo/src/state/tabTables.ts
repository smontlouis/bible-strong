import generateUUID from '~helpers/generateUUID'
import type { TabGroup } from './tabs'

/**
 * Tabs of one group laid side by side, each column holding one Tab (ADR-0137). It only refers to
 * the Tabs of the group, which stay ordinary Tabs in `TabGroup.tabs`: an application that does not
 * know tables shows them one at a time.
 */
export interface TabTable {
  id: string
  cols: TabTableColumn[]
}

export interface TabTableColumn {
  /** Share of the width, relative to the other columns. */
  w: number
  /** Tab ids. One per column for now; a later version may stack several. */
  tabs: string[]
}

/** How many columns this version shows. A table written by a later one may hold more. */
export const MAX_TAB_COLUMNS = 2
/** Under this width a column of text becomes hard to read. */
export const MIN_TAB_COLUMN_WIDTH = 320
/** Between two columns: the room the workspace leaves around its page. */
export const TAB_COLUMN_GAP = 8
/** What a column takes from the reader at least, its half of the gap included. */
export const MIN_TAB_COLUMN_ROOM = MIN_TAB_COLUMN_WIDTH + TAB_COLUMN_GAP / 2

export type TabSide = 'left' | 'right'

/** A Tab on screen, from `start` to `end` as shares of the reader's width. */
export type TabColumn = { tabId: string; start: number; end: number }

export const getTableTabIds = (table: TabTable) => table.cols.flatMap(column => column.tabs)

export const findTabTable = (group: TabGroup, tabId: string): TabTable | undefined =>
  group.tables?.find(table => getTableTabIds(table).includes(tabId))

const withActiveTab = (group: TabGroup, activeTabId: string | undefined): TabGroup => {
  const index = group.tabs.findIndex(tab => tab.id === activeTabId)
  return {
    ...group,
    activeTabIndex:
      index >= 0 ? index : Math.max(0, Math.min(group.activeTabIndex, group.tabs.length - 1)),
  }
}

/** Without the Tabs that left the group, nor the tables that no longer lay two Tabs side by side. */
export const pruneTabTables = (group: TabGroup): TabGroup => {
  if (!group.tables?.length) return group
  const tabIds = new Set(group.tabs.map(tab => tab.id))
  const isWhole = group.tables.every(
    table => table.cols.length > 1 && getTableTabIds(table).every(id => tabIds.has(id))
  )
  if (isWhole) return group
  const tables = group.tables
    .map(table => ({
      ...table,
      cols: table.cols
        .map(column => ({ ...column, tabs: column.tabs.filter(id => tabIds.has(id)) }))
        .filter(column => column.tabs.length > 0),
    }))
    .filter(table => table.cols.length > 1)
  // An empty list, never a missing one: Firestore merges, and would keep the former tables.
  return { ...group, tables }
}

const withoutTableTab = (group: TabGroup, tabId: string): TabGroup => {
  if (!findTabTable(group, tabId)) return group
  return {
    ...group,
    tables: group
      .tables!.map(table => ({
        ...table,
        cols: table.cols
          .map(column => ({ ...column, tabs: column.tabs.filter(id => id !== tabId) }))
          .filter(column => column.tabs.length > 0),
      }))
      .filter(table => table.cols.length > 1),
  }
}

/** Brings the Tabs of each table together in the group's order: they are neighbours on a phone. */
const gatherTableTabs = (group: TabGroup): TabGroup => {
  if (!group.tables?.length) return group
  const activeTabId = group.tabs[group.activeTabIndex]?.id
  const placed = new Set<string>()
  const tabs = group.tabs.flatMap(tab => {
    if (placed.has(tab.id)) return []
    const table = findTabTable(group, tab.id)
    return (table ? getTableTabIds(table) : [tab.id]).flatMap(id => {
      const member = group.tabs.find(candidate => candidate.id === id)
      if (!member || placed.has(id)) return []
      placed.add(id)
      return [member]
    })
  })
  return withActiveTab({ ...group, tabs }, activeTabId)
}

/**
 * A Tab was moved in the sidebar. Away from the Tabs it was laid beside, it leaves them; still next
 * to them, the columns take the order of the list.
 */
export const followSidebarMove = (group: TabGroup, movedTabId: string): TabGroup => {
  const pruned = pruneTabTables(group)
  const table = findTabTable(pruned, movedTabId)
  if (!table) return gatherTableTabs(pruned)
  const members = getTableTabIds(table)
  const positions = new Map(pruned.tabs.map((tab, index) => [tab.id, index]))
  const at = positions.get(movedTabId)!
  const isBeside = members.some(id => id !== movedTabId && Math.abs(positions.get(id)! - at) === 1)
  if (!isBeside) return withoutTableTab(pruned, movedTabId)
  const cols = [...table.cols].sort((a, b) => positions.get(a.tabs[0])! - positions.get(b.tabs[0])!)
  return gatherTableTabs({
    ...pruned,
    tables: pruned.tables!.map(candidate =>
      candidate.id === table.id ? { ...candidate, cols } : candidate
    ),
  })
}

/**
 * Lays a Tab beside another one, and selects it. A Tab of another group joins the group of the one
 * it goes beside. Once every column is taken, it takes the place of the farthest one, whose Tab
 * stays in the group. Null when there is nothing to lay.
 */
export const placeTabBeside = (
  groups: TabGroup[],
  { tabId, besideTabId, side }: { tabId: string; besideTabId: string; side: TabSide },
  now = Date.now()
): TabGroup[] | null => {
  const from = groups.find(group => group.tabs.some(tab => tab.id === tabId))
  const to = groups.find(group => group.tabs.some(tab => tab.id === besideTabId))
  if (!from || !to || tabId === besideTabId) return null
  const tab = from.tabs.find(candidate => candidate.id === tabId)!

  const place = (group: TabGroup): TabGroup => {
    const known = group.id === from.id ? group : { ...group, tabs: [...group.tabs, tab] }
    // Moving to the other side of the same table keeps the widths of its columns.
    const former = findTabTable(known, besideTabId)
    const width = former?.cols.find(column => column.tabs.includes(tabId))?.w
    const alone = withoutTableTab(known, tabId)
    const cols = former
      ? former.cols
          .map(column => ({ ...column, tabs: column.tabs.filter(id => id !== tabId) }))
          .filter(column => column.tabs.length > 0)
      : [{ w: 1, tabs: [besideTabId] }]
    const besideIndex = cols.findIndex(column => column.tabs.includes(besideTabId))
    const column = { w: width ?? cols[besideIndex].w, tabs: [tabId] }
    cols.splice(besideIndex + (side === 'right' ? 1 : 0), 0, column)
    while (cols.length > MAX_TAB_COLUMNS) {
      const last = cols.length - 1
      const beside = cols.findIndex(candidate => candidate.tabs.includes(besideTabId))
      const dropped = beside > last - beside ? 0 : last
      const target = cols[dropped] === column ? last - dropped : dropped
      const [removed] = cols.splice(target, 1)
      column.w = removed.w
    }
    const table: TabTable = { id: former?.id ?? `table-${generateUUID()}`, cols }
    const others = (alone.tables ?? []).filter(candidate => candidate.id !== table.id)
    return {
      ...withActiveTab(gatherTableTabs({ ...alone, tables: [...others, table] }), tabId),
      updatedAt: now,
    }
  }

  return groups.map(group => {
    if (group.id === to.id) return place(group)
    if (group.id !== from.id) return group
    const activeTabId = group.tabs[group.activeTabIndex]?.id
    const tabs = group.tabs.filter(candidate => candidate.id !== tabId)
    return withActiveTab(pruneTabTables({ ...group, tabs, updatedAt: now }), activeTabId)
  })
}

/** Takes a Tab away from the ones it was laid beside. It stays where it is in the group. */
export const separateTab = (groups: TabGroup[], tabId: string, now = Date.now()): TabGroup[] =>
  groups.map(group =>
    findTabTable(group, tabId) ? { ...withoutTableTab(group, tabId), updatedAt: now } : group
  )

export const resizeTabTable = (
  groups: TabGroup[],
  tableId: string,
  widths: number[],
  now = Date.now()
): TabGroup[] =>
  groups.map(group =>
    group.tables?.some(table => table.id === tableId)
      ? {
          ...group,
          updatedAt: now,
          tables: group.tables.map(table =>
            table.id === tableId
              ? {
                  ...table,
                  cols: table.cols.map((column, i) => ({ ...column, w: widths[i] ?? column.w })),
                }
              : table
          ),
        }
      : group
  )

/**
 * The columns on screen around the active Tab, or null when it stands alone: not in a table, or a
 * reader too narrow for two columns. The table itself never changes with the width.
 */
export const getTabColumns = (
  group: TabGroup,
  activeTabId: string,
  readerWidth: number,
  widths?: number[]
): TabColumn[] | null => {
  const room = Math.min(MAX_TAB_COLUMNS, Math.floor(readerWidth / MIN_TAB_COLUMN_ROOM))
  const table = findTabTable(pruneTabTables(group), activeTabId)
  if (!table || room < 2) return null
  const sized = table.cols.map((column, i) => ({ ...column, w: widths?.[i] ?? column.w }))
  const activeIndex = sized.findIndex(column => column.tabs.includes(activeTabId))
  const shown = sized.filter((_, i) =>
    activeIndex < room ? i < room : i < room - 1 || i === activeIndex
  )
  const total = shown.reduce((sum, column) => sum + (column.w > 0 ? column.w : 1), 0)
  // A narrower reader than the one the widths were chosen in still gives each column its minimum.
  const minimum = MIN_TAB_COLUMN_ROOM / readerWidth
  let start = 0
  return shown.map((column, i) => {
    const share = (column.w > 0 ? column.w : 1) / total
    const left = (shown.length - 1 - i) * minimum
    const width =
      i === shown.length - 1 ? 1 - start : Math.min(Math.max(share, minimum), 1 - start - left)
    const end = i === shown.length - 1 ? 1 : start + width
    const shownColumn = {
      tabId: column.tabs.includes(activeTabId) ? activeTabId : column.tabs[0],
      start,
      end,
    }
    start = end
    return shownColumn
  })
}

export const isSameTabColumns = (a: TabColumn[] | null, b: TabColumn[] | null) =>
  a === b ||
  (!!a &&
    !!b &&
    a.length === b.length &&
    a.every(
      (column, i) =>
        column.tabId === b[i].tabId && column.start === b[i].start && column.end === b[i].end
    ))
