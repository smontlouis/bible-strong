import generateUUID from '~helpers/generateUUID'
import type { TabGroup } from './tabs'

/**
 * Tabs of one group laid side by side, in columns of one or several Tabs (ADR-0137). It only refers to
 * the Tabs of the group, which stay ordinary Tabs in `TabGroup.tabs`: an application that does not
 * know tables shows them one at a time.
 */
export interface TabTable {
  id: string
  cols: TabTableColumn[]
  /** Tabs that stay where they are, instead of following the text being read (tabFollowing.ts). */
  off?: string[]
}

export interface TabTableColumn {
  /** Share of the width, relative to the other columns. */
  w: number
  /** Tab ids, from top to bottom. */
  tabs: string[]
}

export const MAX_TAB_COLUMNS = 4
/** Under this width a column of text becomes hard to read. */
export const MIN_TAB_COLUMN_WIDTH = 320
/** Between two columns: the room the workspace leaves around its page. */
export const TAB_COLUMN_GAP = 8
/** What a column takes from the reader at least, its half of the gap included. */
export const MIN_TAB_COLUMN_ROOM = MIN_TAB_COLUMN_WIDTH + TAB_COLUMN_GAP / 2

/** Under this height a Tab above another one shows too little: they take turns instead. */
export const MIN_TAB_ROW_HEIGHT = 240
/** The names of the Tabs that take turns in one place, above the one shown. */
export const TAB_STRIP_HEIGHT = 40

export type TabSide = 'left' | 'right' | 'above' | 'below'

/** A Tab on screen, its edges as shares of the reader's width and height. */
export type TabColumn = {
  tabId: string
  start: number
  end: number
  top: number
  bottom: number
  /** The Tabs that take turns in this place, for want of room: this one is shown. */
  strip?: string[]
}

export const getTableTabIds = (table: TabTable) => table.cols.flatMap(column => column.tabs)

export const findTabTable = (group: TabGroup, tabId: string): TabTable | undefined =>
  group.tables?.find(table => getTableTabIds(table).includes(tabId))

/** The Tabs of a row of the sidebar: those laid side by side share one. */
export const getRowTabIds = (group: TabGroup, tabId: string): string[] => {
  const table = findTabTable(group, tabId)
  return table ? getTableTabIds(table) : [tabId]
}

/** The rows of a group in the sidebar, each by the first of its Tabs. */
export const getSidebarRows = (group: TabGroup): string[] => {
  const listed = new Set<string>()
  return group.tabs.flatMap(({ id }) => {
    if (listed.has(id)) return []
    getRowTabIds(group, id).forEach(member => listed.add(member))
    return [id]
  })
}

const withActiveTab = (group: TabGroup, activeTabId: string | undefined): TabGroup => {
  const index = group.tabs.findIndex(tab => tab.id === activeTabId)
  return {
    ...group,
    activeTabIndex:
      index >= 0 ? index : Math.max(0, Math.min(group.activeTabIndex, group.tabs.length - 1)),
  }
}

/** The tables that still lay several Tabs side by side, without what they no longer hold. */
const cleanTables = (tables: TabTable[], isKept: (tabId: string) => boolean): TabTable[] =>
  tables
    .map(({ off, ...table }) => {
      const stillOff = off?.filter(isKept)
      return {
        ...table,
        cols: table.cols
          .map(column => ({ ...column, tabs: column.tabs.filter(isKept) }))
          .filter(column => column.tabs.length > 0),
        ...(stillOff?.length && { off: stillOff }),
      }
    })
    .filter(table => getTableTabIds(table).length > 1)

/** Without the Tabs that left the group, nor the tables that no longer lay two Tabs side by side. */
export const pruneTabTables = (group: TabGroup): TabGroup => {
  if (!group.tables?.length) return group
  const tabIds = new Set(group.tabs.map(tab => tab.id))
  const isWhole = group.tables.every(
    table => getTableTabIds(table).length > 1 && getTableTabIds(table).every(id => tabIds.has(id))
  )
  if (isWhole) return group
  // An empty list, never a missing one: Firestore merges, and would keep the former tables.
  return { ...group, tables: cleanTables(group.tables, id => tabIds.has(id)) }
}

const withoutTableTab = (group: TabGroup, tabId: string): TabGroup =>
  findTabTable(group, tabId)
    ? { ...group, tables: cleanTables(group.tables!, id => id !== tabId) }
    : group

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
  const cols = table.cols
    .map(column => ({
      ...column,
      tabs: [...column.tabs].sort((a, b) => positions.get(a)! - positions.get(b)!),
    }))
    .sort((a, b) => positions.get(a.tabs[0])! - positions.get(b.tabs[0])!)
  return gatherTableTabs({
    ...pruned,
    tables: pruned.tables!.map(candidate =>
      candidate.id === table.id ? { ...candidate, cols } : candidate
    ),
  })
}

/**
 * Lays a Tab beside another one, or above or below it, and selects it. A Tab of another group joins
 * the group of the one it goes beside. Once every column is taken, it goes below that one. Null when
 * there is nothing to lay.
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
    const width = former?.cols.find(({ tabs }) => tabs.length === 1 && tabs[0] === tabId)?.w
    const alone = withoutTableTab(known, tabId)
    const cols = former
      ? former.cols
          .map(column => ({ ...column, tabs: column.tabs.filter(id => id !== tabId) }))
          .filter(column => column.tabs.length > 0)
      : [{ w: 1, tabs: [besideTabId] }]
    const besideIndex = cols.findIndex(column => column.tabs.includes(besideTabId))
    const isBeside = side === 'left' || side === 'right'
    if (isBeside && cols.length < MAX_TAB_COLUMNS) {
      const column = { w: width ?? cols[besideIndex].w, tabs: [tabId] }
      cols.splice(besideIndex + (side === 'right' ? 1 : 0), 0, column)
    } else {
      const { tabs } = cols[besideIndex]
      tabs.splice(tabs.indexOf(besideTabId) + (side === 'above' ? 0 : 1), 0, tabId)
    }
    const table: TabTable = {
      ...former,
      id: former?.id ?? `table-${generateUUID()}`,
      cols,
    }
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

/** Replaces one table of a group. */
export const updateTabTable = (
  group: TabGroup,
  tableId: string,
  update: (table: TabTable) => TabTable
): TabGroup => ({
  ...group,
  tables: group.tables?.map(table => (table.id === tableId ? update(table) : table)),
})

/** One table for several Tabs of a group, a column each: a ready-made arrangement. */
export const layTabsSideBySide = (group: TabGroup, tabIds: string[]): TabGroup =>
  gatherTableTabs({
    ...group,
    tables: [
      ...cleanTables(group.tables ?? [], id => !tabIds.includes(id)),
      { id: `table-${generateUUID()}`, cols: tabIds.map(id => ({ w: 1, tabs: [id] })) },
    ],
  })

type TabColumnsRoom = {
  width: number
  /** 0 when it is not known yet. */
  height?: number
  /** Widths being dragged, in the place of those of the table. */
  widths?: number[]
  /** Tabs from the last one worked in: the first of those that take turns is shown. */
  recentTabIds?: string[]
}

/**
 * The Tabs on screen around the active one, or null when it stands alone, in no table. For want of
 * room, the last columns take turns in one place, and so do the Tabs of a column too low. The table
 * itself never changes with the window.
 */
export const getTabColumns = (
  group: TabGroup,
  activeTabId: string,
  { width: readerWidth, height = 0, widths, recentTabIds = [] }: TabColumnsRoom
): TabColumn[] | null => {
  const table = findTabTable(pruneTabTables(group), activeTabId)
  if (!table || readerWidth <= 0) return null
  const room = Math.max(1, Math.min(MAX_TAB_COLUMNS, Math.floor(readerWidth / MIN_TAB_COLUMN_ROOM)))
  const sized = table.cols.map((column, i) => ({ ...column, w: widths?.[i] ?? column.w }))
  const isFolded = sized.length > room
  const places = isFolded
    ? [
        ...sized.slice(0, room - 1),
        { w: sized[room - 1].w, tabs: sized.slice(room - 1).flatMap(column => column.tabs) },
      ]
    : sized
  const total = places.reduce((sum, column) => sum + (column.w > 0 ? column.w : 1), 0)
  // A narrower reader than the one the widths were chosen in still gives each column its minimum.
  const minimum = MIN_TAB_COLUMN_ROOM / readerWidth
  let start = 0
  return places.flatMap((column, i) => {
    const isLast = i === places.length - 1
    const share = (column.w > 0 ? column.w : 1) / total
    const left = (places.length - 1 - i) * minimum
    const end = isLast ? 1 : start + Math.min(Math.max(share, minimum), 1 - start - left)
    const edges = { start, end }
    start = end
    const { tabs } = column
    const isLow = height > 0 && height / tabs.length < MIN_TAB_ROW_HEIGHT
    if (tabs.length > 1 && ((isFolded && isLast) || isLow)) {
      const tabId = [activeTabId, ...recentTabIds].find(id => tabs.includes(id)) ?? tabs[0]
      return [{ tabId, ...edges, top: 0, bottom: 1, strip: tabs }]
    }
    return tabs.map((tabId, row) => ({
      tabId,
      ...edges,
      top: row / tabs.length,
      bottom: (row + 1) / tabs.length,
    }))
  })
}

export const isSameTabColumns = (a: TabColumn[] | null, b: TabColumn[] | null) =>
  a === b || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b))
