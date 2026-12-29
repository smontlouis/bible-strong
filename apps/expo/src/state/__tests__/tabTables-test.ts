import type { TabGroup, TabItem } from '../tabs'
import { applySidebarDrop } from '../sidebarDragDrop'
import {
  findTabTable,
  getTabColumns,
  placeTabBeside,
  pruneTabTables,
  resizeTabTable,
  separateTab,
} from '../tabTables'
import { moveTabToGroup, updateTabGroupTabs } from '../tabWorkspace'

jest.mock('~helpers/generateUUID', () => ({ __esModule: true, default: () => 'new' }))

const tab = (id: string) => ({ id, title: id, type: 'new', data: {}, isRemovable: true }) as TabItem
const group = (id: string, tabIds: string, active = 0, cols?: string): TabGroup => ({
  id,
  name: id,
  isDefault: id === 'g',
  tabs: [...tabIds].map(tab),
  activeTabIndex: active,
  createdAt: 1,
  updatedAt: 1,
  ...(cols && { tables: [{ id: 't', cols: [...cols].map(tabId => ({ w: 1, tabs: [tabId] })) }] }),
})
const order = (value: TabGroup) => value.tabs.map(item => item.id).join('')
const columns = (value: TabGroup) =>
  value.tables?.map(table => table.cols.map(column => column.tabs.join('+')).join('|'))
const active = (value: TabGroup) => value.tabs[value.activeTabIndex]?.id

describe('placeTabBeside', () => {
  it('lays a tab beside another, makes them neighbours and selects it', () => {
    const [placed] = placeTabBeside(
      [group('g', 'abcd')],
      { tabId: 'd', besideTabId: 'a', side: 'right' },
      9
    )!
    expect(columns(placed)).toEqual(['a|d'])
    expect(order(placed)).toBe('adbc')
    expect(active(placed)).toBe('d')
    expect(placed.updatedAt).toBe(9)
  })

  it('goes on the left as well', () => {
    const [placed] = placeTabBeside([group('g', 'abc')], {
      tabId: 'c',
      besideTabId: 'a',
      side: 'left',
    })!
    expect(columns(placed)).toEqual(['c|a'])
    expect(order(placed)).toBe('cab')
  })

  it('takes the place and the width of the farthest column once both are taken', () => {
    const start = group('g', 'abc', 0, 'ab')
    start.tables![0].cols[1].w = 3
    const right = placeTabBeside([start], { tabId: 'c', besideTabId: 'a', side: 'right' })![0]
    expect(columns(right)).toEqual(['a|c'])
    expect(right.tables![0].cols.map(column => column.w)).toEqual([1, 3])
    expect(order(right)).toBe('acb')
    const left = placeTabBeside([start], { tabId: 'c', besideTabId: 'b', side: 'left' })![0]
    expect(columns(left)).toEqual(['c|b'])
  })

  it('swaps two columns with their widths', () => {
    const start = group('g', 'ab', 0, 'ab')
    start.tables![0].cols[0].w = 2
    const [placed] = placeTabBeside([start], { tabId: 'a', besideTabId: 'b', side: 'right' })!
    expect(columns(placed)).toEqual(['b|a'])
    expect(placed.tables![0].cols.map(column => column.w)).toEqual([1, 2])
  })

  it('brings a tab over from another group and leaves its former table', () => {
    const [to, from] = placeTabBeside([group('g', 'ab', 1), group('h', 'xyz', 2, 'xy')], {
      tabId: 'x',
      besideTabId: 'b',
      side: 'right',
    })!
    expect(order(to)).toBe('abx')
    expect(columns(to)).toEqual(['b|x'])
    expect(order(from)).toBe('yz')
    expect(columns(from)).toEqual([])
    expect(active(from)).toBe('z')
  })

  it('refuses a tab beside itself or an unknown one', () => {
    const groups = [group('g', 'ab')]
    expect(placeTabBeside(groups, { tabId: 'a', besideTabId: 'a', side: 'left' })).toBeNull()
    expect(placeTabBeside(groups, { tabId: 'a', besideTabId: 'z', side: 'left' })).toBeNull()
  })
})

describe('tables follow their tabs', () => {
  it('forgets a table when one of its two tabs closes', () => {
    const [closed] = updateTabGroupTabs([group('g', 'abc', 0, 'ab')], 'g', [tab('b'), tab('c')])
    // An empty list, not a missing field: Firestore merges what it is sent.
    expect(closed.tables).toEqual([])
  })

  it('keeps the same tables when a tab only changes', () => {
    const start = group('g', 'ab', 0, 'ab')
    const [edited] = updateTabGroupTabs([start], 'g', [{ ...tab('a'), title: 'A' }, tab('b')])
    expect(edited.tables).toBe(start.tables)
  })

  it('forgets a table when a tab moves to another group', () => {
    const { groups } = moveTabToGroup([group('g', 'ab', 0, 'ab'), group('h', 'x')], {
      tabId: 'b',
      fromGroupId: 'g',
      toGroupId: 'h',
      cacheTabIds: [],
    })
    expect(groups[0].tables).toEqual([])
  })

  it('separates two tabs and leaves them in place', () => {
    const [separated] = separateTab([group('g', 'abc', 1, 'ab')], 'b')
    expect(separated.tables).toEqual([])
    expect(order(separated)).toBe('abc')
    expect(active(separated)).toBe('b')
  })

  it('leaves a group without tables untouched', () => {
    const plain = group('g', 'ab')
    expect(pruneTabTables(plain)).toBe(plain)
  })
})

describe('moving a tab in the sidebar', () => {
  const drop = (start: TabGroup, tabId: string, before?: string) =>
    applySidebarDrop(
      [start],
      'g',
      { kind: 'tab', groupId: 'g', tabId },
      { groupId: 'g', tabId: before, edge: before ? 'before' : 'inside' }
    )!.groups[0]

  it('takes a tab moved away out of the table', () => {
    const moved = drop(group('g', 'abcd', 0, 'ab'), 'b')
    expect(order(moved)).toBe('acdb')
    expect(moved.tables).toEqual([])
  })

  it('swaps the columns with the rows', () => {
    const moved = drop(group('g', 'abc', 0, 'ab'), 'b', 'a')
    expect(order(moved)).toBe('bac')
    expect(columns(moved)).toEqual(['b|a'])
  })

  it('keeps the two together when another tab is dropped between them', () => {
    const moved = drop(group('g', 'abc', 0, 'ab'), 'c', 'b')
    expect(order(moved)).toBe('abc')
    expect(columns(moved)).toEqual(['a|b'])
  })
})

describe('getTabColumns', () => {
  const pair = group('g', 'abc', 0, 'ab')

  it('shows both columns around the active tab', () => {
    expect(getTabColumns(pair, 'b', 1000)).toEqual([
      { tabId: 'a', start: 0, end: 0.5 },
      { tabId: 'b', start: 0.5, end: 1 },
    ])
  })

  it('shows a tab alone when it is in no table, or when the reader is narrow', () => {
    expect(getTabColumns(pair, 'c', 1000)).toBeNull()
    expect(getTabColumns(pair, 'a', 647)).toBeNull()
  })

  it('keeps each column readable, whatever its share', () => {
    const [sized] = resizeTabTable([pair], 't', [9, 1])
    expect(getTabColumns(sized, 'a', 1000)![0].end).toBeCloseTo(0.676)
    expect(getTabColumns(resizeTabTable([pair], 't', [1, 9])[0], 'a', 1000)![0].end).toBeCloseTo(
      0.324
    )
  })

  it('shows what fits of a table with more columns, the active tab always', () => {
    const wide = group('g', 'abc', 0, 'abc')
    expect(getTabColumns(wide, 'a', 2000)!.map(column => column.tabId)).toEqual(['a', 'b'])
    expect(getTabColumns(wide, 'c', 2000)!.map(column => column.tabId)).toEqual(['a', 'c'])
    expect(findTabTable(wide, 'c')!.cols).toHaveLength(3)
  })
})
