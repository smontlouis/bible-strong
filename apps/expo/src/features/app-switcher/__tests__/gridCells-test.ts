import type { TabTable } from '~state/tabTables'
import { getTabGrid } from '../AppSwitcherScreen/gridCells'

jest.mock('~helpers/generateUUID', () => ({ __esModule: true, default: () => 'new' }))

const table = (id: string, ...tabs: string[]): TabTable => ({
  id,
  cols: tabs.map(tabId => ({ w: 1, tabs: [tabId] })),
})
const show = ({ cells }: ReturnType<typeof getTabGrid>) =>
  cells
    .map(({ tabIndex, isUnderTitle }) => `${isUnderTitle ? '^' : ''}${tabIndex ?? '-'}`)
    .join(' ')

describe('getTabGrid', () => {
  it('lists Tabs one after another when none is kept with another', () => {
    const grid = getTabGrid(['a', 'b', 'c'], [], 2)
    expect(show(grid)).toBe('0 1 2')
    expect(grid.frames).toEqual([])
  })

  it('gives the Tabs kept together whole rows, in a frame', () => {
    const tables = [table('t', 'b', 'c', 'd'), table('u', 'f', 'g')]
    const grid = getTabGrid(['a', 'b', 'c', 'd', 'e', 'f', 'g'], tables, 2)
    expect(show(grid)).toBe('0 - ^1 ^2 3 - 4 - ^5 ^6')
    expect(grid.frames).toEqual([
      { key: 't', firstTabIndex: 1, rowsAbove: 1, framesAbove: 0, rows: 2 },
      { key: 'u', firstTabIndex: 5, rowsAbove: 4, framesAbove: 1, rows: 1 },
    ])
    expect(new Set(grid.cells.map(({ key }) => key)).size).toBe(grid.cells.length)
  })

  it('draws no frame around the only Tab left of a set', () => {
    const grid = getTabGrid(['a', 'b'], [table('t', 'b', 'gone')], 2)
    expect(show(grid)).toBe('0 1')
    expect(grid.frames).toEqual([])
  })
})
