import type { TabGroup, TabItem } from '../tabs'
import { applySidebarDrop } from '../sidebarDragDrop'
import {
  canRestoreTabs,
  findTabTable,
  getRowTabIds,
  getSidebarRows,
  getTabColumns,
  placeTabBeside,
  pruneTabTables,
  replaceTableTab,
  resizeTabTable,
  restoreTabs,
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

describe('replaceTableTab', () => {
  it('brings a tab in the place of a new one, which goes away', () => {
    const before = { ...group('g', 'abnd', 2, 'anb') }
    const next = replaceTableTab(before, 'n', 'd')
    expect(columns(next)).toEqual(['a|d|b'])
    expect(order(next)).toBe('adb')
    expect(active(next)).toBe('d')
  })

  it('leaves alone a tab in no table', () => {
    const before = group('g', 'ab')
    expect(replaceTableTab(before, 'a', 'b')).toBe(before)
  })
})

describe('restoreTabs', () => {
  it('brings back a closed tab in its column', () => {
    const before = group('g', 'abcd', 1, 'abc')
    const [closed] = updateTabGroupTabs(
      [before],
      'g',
      before.tabs.filter(({ id }) => id !== 'b')
    )
    expect(columns(closed)).toEqual(['a|c'])
    const restored = restoreTabs(closed, before, ['b'])
    expect(columns(restored)).toEqual(['a|b|c'])
    expect(order(restored)).toBe('abcd')
    expect(active(restored)).toBe('b')
  })

  it('brings back a tab taken off the screen, without those closed since', () => {
    const before = group('g', 'abc', 1, 'abc')
    const [left] = separateTab([before], 'b')
    const [without] = updateTabGroupTabs(
      [left],
      'g',
      left.tabs.filter(({ id }) => id !== 'c')
    )
    expect(columns(restoreTabs(without, before, ['b']))).toEqual(['a|b'])
  })

  it('brings back a whole row closed', () => {
    const before = group('g', 'abc', 0, 'ab')
    const [closed] = updateTabGroupTabs(
      [before],
      'g',
      before.tabs.filter(({ id }) => id === 'c')
    )
    const restored = restoreTabs(closed, before, ['a', 'b'])
    expect(columns(restored)).toEqual(['a|b'])
    expect(order(restored)).toBe('abc')
  })
})

describe('canRestoreTabs', () => {
  const before = group('g', 'abc', 1, 'abc')

  it('offers the way back from a tab closed or taken off the screen, until it is back', () => {
    const closed = { ...before, tabs: before.tabs.filter(({ id }) => id !== 'b') }
    const [left] = separateTab([before], 'b')
    for (const after of [closed, left]) {
      expect(canRestoreTabs(after, before, ['b'])).toBe(true)
      expect(canRestoreTabs(restoreTabs(after, before, ['b']), before, ['b'])).toBe(false)
    }
  })
})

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

  it('takes a column of its own, up to four, then goes below', () => {
    const third = placeTabBeside([group('g', 'abc', 0, 'ab')], {
      tabId: 'c',
      besideTabId: 'a',
      side: 'right',
    })![0]
    expect(columns(third)).toEqual(['a|c|b'])
    const fifth = placeTabBeside([group('g', 'abcde', 0, 'abcd')], {
      tabId: 'e',
      besideTabId: 'b',
      side: 'right',
    })![0]
    expect(columns(fifth)).toEqual(['a|b+e|c|d'])
  })

  it('stacks a tab above or below another one, in its column', () => {
    const place = (side: 'above' | 'below') =>
      columns(
        placeTabBeside([group('g', 'abc', 0, 'ab')], { tabId: 'c', besideTabId: 'b', side })![0]
      )
    expect(place('above')).toEqual(['a|c+b'])
    expect(place('below')).toEqual(['a|b+c'])
    const alone = placeTabBeside([group('g', 'ab')], {
      tabId: 'b',
      besideTabId: 'a',
      side: 'below',
    })![0]
    expect(columns(alone)).toEqual(['a+b'])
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
  const whole = { top: 0, bottom: 1 }
  const names = (value: TabGroup, id: string, room: Parameters<typeof getTabColumns>[2]) =>
    getTabColumns(value, id, room)!.map(column => column.strip?.join('/') ?? column.tabId)

  it('shows both columns around the active tab', () => {
    expect(getTabColumns(pair, 'b', { width: 1000 })).toEqual([
      { tabId: 'a', start: 0, end: 0.5, ...whole },
      { tabId: 'b', start: 0.5, end: 1, ...whole },
    ])
  })

  it('shows a tab alone when it is in no table', () => {
    expect(getTabColumns(pair, 'c', { width: 1000 })).toBeNull()
    expect(getTabColumns(pair, 'a', { width: 0 })).toBeNull()
  })

  it('keeps each column readable, whatever its share', () => {
    const [sized] = resizeTabTable([pair], 't', [9, 1])
    expect(getTabColumns(sized, 'a', { width: 1000 })![0].end).toBeCloseTo(0.676)
    const [other] = resizeTabTable([pair], 't', [1, 9])
    expect(getTabColumns(other, 'a', { width: 1000 })![0].end).toBeCloseTo(0.324)
  })

  it('makes the last columns take turns in one place for want of room', () => {
    const wide = group('g', 'abcd', 0, 'abcd')
    expect(names(wide, 'a', { width: 1400 })).toEqual(['a', 'b', 'c', 'd'])
    expect(names(wide, 'a', { width: 1000 })).toEqual(['a', 'b', 'c/d'])
    expect(names(wide, 'a', { width: 600 })).toEqual(['a/b/c/d'])
    expect(getTabColumns(wide, 'd', { width: 700 })!.at(-1)!.tabId).toBe('d')
    // The one shown is the last one worked in.
    expect(
      getTabColumns(wide, 'a', { width: 700, recentTabIds: ['a', 'c', 'b'] })!.at(-1)!.tabId
    ).toBe('c')
    expect(findTabTable(wide, 'c')!.cols).toHaveLength(4)
  })

  it('stacks the tabs of a column, or makes them take turns when it is too low', () => {
    const stacked = group('g', 'abc', 0, 'ab')
    stacked.tables![0].cols[1].tabs = ['b', 'c']
    expect(getTabColumns(stacked, 'a', { width: 1000, height: 800 })!.slice(1)).toEqual([
      { tabId: 'b', start: 0.5, end: 1, top: 0, bottom: 0.5 },
      { tabId: 'c', start: 0.5, end: 1, top: 0.5, bottom: 1 },
    ])
    expect(names(stacked, 'a', { width: 1000, height: 400 })).toEqual(['a', 'b/c'])
  })
})

describe('rows of the sidebar', () => {
  it('gives one row to the tabs side by side, by the first of them', () => {
    const laid = group('g', 'abcd', 0, 'bd')
    expect(getSidebarRows(laid)).toEqual(['a', 'b', 'c'])
    expect(getRowTabIds(laid, 'd')).toEqual(['b', 'd'])
    expect(getRowTabIds(laid, 'a')).toEqual(['a'])
  })

  it('moves the whole row, laid as it was, into another group', () => {
    const result = applySidebarDrop(
      [group('g', 'abcd', 1, 'bd'), group('w', 'xy')],
      'g',
      { kind: 'tab', groupId: 'g', tabId: 'b', tabIds: ['b', 'd'] },
      { groupId: 'w', tabId: 'y', edge: 'before' }
    )!
    expect(result.groups.map(order)).toEqual(['ac', 'xbdy'])
    expect(result.groups.map(columns)).toEqual([[], ['b|d']])
    expect(result.activeGroupId).toBe('w')
    expect(active(result.groups[1])).toBe('b')
  })

  it('reorders the row in its group without parting its tabs', () => {
    const { groups } = applySidebarDrop(
      [group('g', 'abdc', 0, 'bd')],
      'g',
      { kind: 'tab', groupId: 'g', tabId: 'b', tabIds: ['b', 'd'] },
      { groupId: 'g', edge: 'inside' }
    )!
    expect(order(groups[0])).toBe('acbd')
    expect(columns(groups[0])).toEqual(['b|d'])
    expect(active(groups[0])).toBe('a')
  })
})
