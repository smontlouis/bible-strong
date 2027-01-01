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
  /** Tabs lifted above the others in a window. They keep their place in `cols`, to go back to it. */
  floats?: TabFloat[]
  /** Tabs put away for a while, floating or not: only their name shows, at the bottom. */
  small?: string[]
}

/** The window of a Tab, as shares of the reader's width and height. */
export type TabFloat = { tabId: string; x: number; y: number; w: number; h: number }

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

/** The bar under the Tabs, and the room it takes from them with its gap. */
export const READER_BAR_HEIGHT = 32
export const READER_BAR_ROOM = READER_BAR_HEIGHT + TAB_COLUMN_GAP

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

/** The windows and the Tabs put away of a table. One Tab at least stays laid under them. */
const getLiftedTabs = (table: TabTable) => {
  const tabIds = getTableTabIds(table)
  let floats = (table.floats ?? []).filter(({ tabId }) => tabIds.includes(tabId))
  let small = (table.small ?? []).filter(tabId => tabIds.includes(tabId))
  const isLifted = (tabId: string) =>
    small.includes(tabId) || floats.some(float => float.tabId === tabId)
  if (tabIds.every(isLifted)) {
    const laidId = tabIds.find(tabId => !small.includes(tabId)) ?? tabIds[0]
    floats = floats.filter(({ tabId }) => tabId !== laidId)
    small = small.filter(tabId => tabId !== laidId)
  }
  return { floats, small, isLifted: (tabId: string) => isLifted(tabId) }
}

export const getTabFloats = (table: TabTable) => getLiftedTabs(table).floats
export const getSmallTabIds = (table: TabTable) => getLiftedTabs(table).small

/** The columns under the windows: without the Tabs that float or are put away. */
export const getLaidColumns = (table: TabTable): TabTableColumn[] => {
  const { isLifted } = getLiftedTabs(table)
  return table.cols
    .map(column => ({ ...column, tabs: column.tabs.filter(tabId => !isLifted(tabId)) }))
    .filter(column => column.tabs.length > 0)
}

/** Too narrow for two columns, the reader has no windows either: every Tab takes its turn. */
export const hasFloatRoom = (readerWidth: number) => readerWidth >= 2 * MIN_TAB_COLUMN_ROOM

export const getReaderColumns = (table: TabTable, readerWidth: number) =>
  hasFloatRoom(readerWidth) ? getLaidColumns(table) : table.cols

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
    .map(({ off, floats, small, ...table }) => {
      const stillOff = off?.filter(isKept)
      const stillFloating = floats?.filter(({ tabId }) => isKept(tabId))
      const stillSmall = small?.filter(isKept)
      return {
        ...table,
        cols: table.cols
          .map(column => ({ ...column, tabs: column.tabs.filter(isKept) }))
          .filter(column => column.tabs.length > 0),
        ...(stillOff?.length && { off: stillOff }),
        ...(stillFloating?.length && { floats: stillFloating }),
        ...(stillSmall?.length && { small: stillSmall }),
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
    // Laid somewhere, a Tab no longer floats
    const lifted = former && {
      floats: former.floats?.filter(float => float.tabId !== tabId),
      small: former.small?.filter(id => id !== tabId),
    }
    const laidCount = former ? getLaidColumns({ ...former, ...lifted, cols }).length : cols.length
    if (isBeside && laidCount < MAX_TAB_COLUMNS) {
      const column = { w: width ?? cols[besideIndex].w, tabs: [tabId] }
      cols.splice(besideIndex + (side === 'right' ? 1 : 0), 0, column)
    } else {
      const { tabs } = cols[besideIndex]
      tabs.splice(tabs.indexOf(besideTabId) + (side === 'above' ? 0 : 1), 0, tabId)
    }
    const table: TabTable = {
      ...former,
      ...(lifted?.floats && { floats: lifted.floats }),
      ...(lifted?.small && { small: lifted.small }),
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

/** Lays a Tab in the place of another one of a table, which leaves the group. */
export const replaceTableTab = (group: TabGroup, formerId: string, tabId: string): TabGroup => {
  if (formerId === tabId || !group.tabs.some(tab => tab.id === tabId)) return group
  const alone = withoutTableTab(group, tabId)
  const table = findTabTable(alone, formerId)
  if (!table) return group
  const replace = (id: string) => (id === formerId ? tabId : id)
  const next: TabTable = {
    ...table,
    cols: table.cols.map(column => ({ ...column, tabs: column.tabs.map(replace) })),
    ...(table.off && { off: table.off.map(replace) }),
    ...(table.floats && {
      floats: table.floats.map(float => ({ ...float, tabId: replace(float.tabId) })),
    }),
    ...(table.small && { small: table.small.map(replace) }),
  }
  return withActiveTab(
    gatherTableTabs({
      ...updateTabTable(alone, table.id, () => next),
      tabs: alone.tabs.filter(tab => tab.id !== formerId),
    }),
    tabId
  )
}

/** Brings back Tabs closed, or taken away from those beside them, as they were in `before`. */
export const restoreTabs = (group: TabGroup, before: TabGroup, tabIds: string[]): TabGroup => {
  const tabs = [...group.tabs]
  before.tabs.forEach((tab, index) => {
    if (tabIds.includes(tab.id) && !tabs.some(({ id }) => id === tab.id)) {
      tabs.splice(Math.min(index, tabs.length), 0, tab)
    }
  })
  const isThere = (id: string) => tabs.some(tab => tab.id === id)
  const former = cleanTables(
    before.tables?.filter(table => getTableTabIds(table).some(id => tabIds.includes(id))) ?? [],
    isThere
  )
  const formerIds = former.flatMap(getTableTabIds)
  const others = cleanTables(group.tables ?? [], id => isThere(id) && !formerIds.includes(id))
  return withActiveTab(
    gatherTableTabs({ ...group, tabs, tables: [...others, ...former] }),
    tabIds[0]
  )
}

/** Whether these Tabs are still closed, or away from those they were laid beside in `before`. */
export const canRestoreTabs = (group: TabGroup, before: TabGroup, tabIds: string[]) =>
  tabIds.some(
    tabId =>
      !group.tabs.some(tab => tab.id === tabId) ||
      (!!findTabTable(before, tabId) && !findTabTable(group, tabId))
  )

/** Takes the Tabs of a table away from each other. */
export const separateTable = (group: TabGroup, tableId: string): TabGroup => ({
  ...group,
  tables: group.tables?.filter(table => table.id !== tableId),
})

/** Gives their widths to the columns laid. The columns out of sight keep theirs in proportion. */
const resizeColumns = (table: TabTable, widths: number[]): TabTable => {
  const laid = getLaidColumns(table)
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
  const scale = sum(widths) / (sum(laid.map(({ w }) => w)) || 1)
  let at = 0
  return {
    ...table,
    cols: table.cols.map(column => {
      const isLaid = laid.some(({ tabs }) => column.tabs.includes(tabs[0]))
      return { ...column, w: isLaid ? (widths[at++] ?? column.w) : column.w * scale }
    }),
  }
}

export const resizeTabTable = (
  groups: TabGroup[],
  tableId: string,
  widths: number[],
  now = Date.now()
): TabGroup[] =>
  groups.map(group =>
    group.tables?.some(table => table.id === tableId)
      ? {
          ...updateTabTable(group, tableId, table => resizeColumns(table, widths)),
          updatedAt: now,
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

const updateTabOfTable = (
  group: TabGroup,
  tabId: string,
  update: (table: TabTable) => TabTable
): TabGroup => {
  const table = findTabTable(group, tabId)
  return table ? updateTabTable(group, table.id, update) : group
}

/** Lifts a Tab above the others in a window, or moves the window it has. */
export const floatTab = (group: TabGroup, float: TabFloat): TabGroup =>
  updateTabOfTable(group, float.tabId, table => ({
    ...table,
    floats: [...getTabFloats(table).filter(({ tabId }) => tabId !== float.tabId), float],
  }))

/** Puts a Tab that floats back in its place among the columns. */
export const putTabBack = (group: TabGroup, tabId: string): TabGroup =>
  updateTabOfTable(group, tabId, table => ({
    ...table,
    floats: getTabFloats(table).filter(float => float.tabId !== tabId),
    small: getSmallTabIds(table).filter(id => id !== tabId),
  }))

/** Puts a Tab away for a while, or shows it again where it was. */
export const setTabSmall = (group: TabGroup, tabId: string, isSmall: boolean): TabGroup =>
  updateTabOfTable(group, tabId, table => {
    const others = getSmallTabIds(table).filter(id => id !== tabId)
    return { ...table, small: isSmall ? [...others, tabId] : others }
  })

/** One table for several Tabs of a group: a ready-made arrangement. */
export const layTabColumns = (group: TabGroup, cols: TabTableColumn[]): TabGroup =>
  gatherTableTabs({
    ...group,
    tables: [
      ...cleanTables(group.tables ?? [], id => !cols.some(({ tabs }) => tabs.includes(id))),
      { id: `table-${generateUUID()}`, cols },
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
  const sized = getReaderColumns(table, readerWidth).map((column, i) => ({
    ...column,
    w: widths?.[i] ?? column.w,
  }))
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
