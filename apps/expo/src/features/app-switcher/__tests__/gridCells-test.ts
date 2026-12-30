import type { TabTable } from '~state/tabTables'
import { getGridCells } from '../AppSwitcherScreen/gridCells'

jest.mock('~helpers/generateUUID', () => ({ __esModule: true, default: () => 'new' }))

const table = (id: string, ...tabs: string[]): TabTable => ({
  id,
  cols: tabs.map(tabId => ({ w: 1, tabs: [tabId] })),
})
const show = (cells: ReturnType<typeof getGridCells>) =>
  cells.map(({ tabIndex, frame }) => `${frame ? '#' : ''}${tabIndex ?? '-'}`).join(' ')

describe('getGridCells', () => {
  it('lists Tabs one after another when none is kept with another', () => {
    expect(show(getGridCells(['a', 'b', 'c'], [], 2))).toBe('0 1 2')
  })

  it('gives the Tabs kept together whole rows', () => {
    const cells = getGridCells(['a', 'b', 'c', 'd', 'e'], [table('t', 'b', 'c', 'd')], 2)
    expect(show(cells)).toBe('0 - #1 #2 #3 #- 4')
    expect(cells.map(({ frame }) => frame?.firstTabIndex)).toEqual([
      undefined,
      undefined,
      1,
      1,
      1,
      1,
      undefined,
    ])
    expect(cells[2].frame).toMatchObject({ isTop: true, isBottom: false, isLeft: true })
    expect(cells[5].frame).toMatchObject({ isTop: false, isBottom: true, isRight: true })
    expect(new Set(cells.map(({ key }) => key)).size).toBe(cells.length)
  })

  it('draws no frame around the only Tab left of a set', () => {
    expect(show(getGridCells(['a', 'b'], [table('t', 'b', 'gone')], 2))).toBe('0 1')
  })
})
