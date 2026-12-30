import type { TabTable } from '~state/tabTables'
import { getTableTabIds } from '~state/tabTables'

/** The part of a frame that a cell of the grid draws. */
export type FramePart = {
  /** Place of the first Tab of the set in the group: the frame takes its name. */
  firstTabIndex: number
  isTop: boolean
  isBottom: boolean
  isLeft: boolean
  isRight: boolean
}

export type GridCell = {
  key: string
  /** Place of the Tab in the group. Missing for a cell left empty. */
  tabIndex?: number
  frame?: FramePart
}

/**
 * The grid of Tabs of a group, `perRow` in a row. The Tabs kept together stand in a frame of their
 * own, on whole rows: the cells before and after them that hold no Tab are left empty.
 */
export const getGridCells = (tabIds: string[], tables: TabTable[], perRow: number): GridCell[] => {
  const cells: GridCell[] = []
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
    const start = cells.length
    members.forEach(id => {
      placed.add(id)
      cells.push({ key: id, tabIndex: tabIds.indexOf(id) })
    })
    fillRow(`after-${table.id}`)
    for (let at = start; at < cells.length; at++) {
      cells[at].frame = {
        firstTabIndex: tabIndex,
        isTop: at < start + perRow,
        isBottom: at >= cells.length - perRow,
        isLeft: at % perRow === 0,
        isRight: at % perRow === perRow - 1,
      }
    }
  })
  return cells
}
