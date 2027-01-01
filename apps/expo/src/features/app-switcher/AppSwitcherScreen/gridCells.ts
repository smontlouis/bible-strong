import type { TabTable } from '~state/tabTables'
import { getTableTabIds } from '~state/tabTables'

export type GridCell = {
  key: string
  /** Place of the Tab in the group. Missing for a cell left empty. */
  tabIndex?: number
  /** In the first row of a frame: it leaves room for its title. */
  isUnderTitle?: boolean
}

/** The frame drawn around Tabs kept together. */
export type GridFrame = {
  key: string
  /** Place of the first Tab of the set in the group: the frame takes its name. */
  firstTabIndex: number
  /** Rows of the grid above it, and frames among them. */
  rowsAbove: number
  framesAbove: number
  rows: number
}

/**
 * The grid of Tabs of a group, `perRow` in a row. The Tabs kept together stand in a frame of their
 * own, on whole rows: the cells before and after them that hold no Tab are left empty.
 */
export const getTabGrid = (tabIds: string[], tables: TabTable[], perRow: number) => {
  const cells: GridCell[] = []
  const frames: GridFrame[] = []
  const placed = new Set<string>()
  const fillRow = (key: string) => {
    for (let n = 0; cells.length % perRow; n++) cells.push({ key: `${key}-${n}` })
  }
  tabIds.forEach((tabId, tabIndex) => {
    if (placed.has(tabId)) return
    const table = tables.find(candidate => getTableTabIds(candidate).includes(tabId))
    const members = table ? getTableTabIds(table).filter(id => tabIds.includes(id)) : []
    if (!table || members.length < 2) {
      cells.push({ key: tabId, tabIndex })
      return
    }
    fillRow(`before-${table.id}`)
    const rowsAbove = cells.length / perRow
    members.forEach((id, place) => {
      placed.add(id)
      cells.push({
        key: id,
        tabIndex: tabIds.indexOf(id),
        ...(place < perRow && { isUnderTitle: true }),
      })
    })
    fillRow(`after-${table.id}`)
    frames.push({
      key: table.id,
      firstTabIndex: tabIndex,
      rowsAbove,
      framesAbove: frames.length,
      rows: cells.length / perRow - rowsAbove,
    })
  })
  return { cells, frames }
}
