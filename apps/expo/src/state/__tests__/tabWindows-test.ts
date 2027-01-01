import type { TabGroup, TabItem } from '../tabs'
import {
  floatTab,
  getLaidColumns,
  getSmallTabIds,
  getTabColumns,
  getTabFloats,
  placeTabBeside,
  pruneTabTables,
  putTabBack,
  resizeTabTable,
  separateTab,
  setTabSmall,
  type TabTable,
} from '../tabTables'
import {
  getFirstWindow,
  getFloatFrame,
  keepInReader,
  resizeWindow,
  toTabFloat,
} from '../tabWindows'

jest.mock('~helpers/generateUUID', () => ({ __esModule: true, default: () => 'new' }))

const reader = { width: 1200, height: 900 }
const group = (tabIds: string, table?: Partial<TabTable>): TabGroup => ({
  id: 'g',
  name: 'g',
  isDefault: true,
  tabs: [...tabIds].map(id => ({ id, title: id, type: 'new', data: {} }) as unknown as TabItem),
  activeTabIndex: 0,
  createdAt: 1,
  updatedAt: 1,
  tables: [{ id: 't', cols: [...tabIds].map(id => ({ w: 1, tabs: [id] })), ...table }],
})
const float = (tabId: string) => ({ tabId, x: 0.5, y: 0.1, w: 0.4, h: 0.5 })
const laid = (value: TabGroup) =>
  getLaidColumns(value.tables![0])
    .map(({ tabs }) => tabs.join('+'))
    .join('|')
const shown = (value: TabGroup, width = 1200) =>
  getTabColumns(value, 'a', { width })?.map(({ tabId, start, end }) => [tabId, start, end])

describe('a Tab that floats', () => {
  it('leaves its room to the others and finds its place again', () => {
    const lifted = floatTab(group('abc'), float('b'))
    expect(shown(lifted)).toEqual([
      ['a', 0, 0.5],
      ['c', 0.5, 1],
    ])
    expect(laid(putTabBack(lifted, 'b'))).toBe('a|b|c')
  })

  it('keeps its window while it is put away', () => {
    const away = setTabSmall(floatTab(group('ab'), float('b')), 'b', true)
    expect(getSmallTabIds(away.tables![0])).toEqual(['b'])
    expect(getTabFloats(setTabSmall(away, 'b', false).tables![0])).toEqual([float('b')])
    expect(getSmallTabIds(putTabBack(away, 'b').tables![0])).toEqual([])
  })

  it('never leaves the reader empty under it', () => {
    const all = group('ab', { floats: [float('a'), float('b')] })
    expect(laid(all)).toBe('a')
    expect(getTabFloats(all.tables![0])).toEqual([float('b')])
    expect(laid(group('ab', { small: ['a', 'b'] }))).toBe('a')
    expect(laid(group('ab', { small: ['a'], floats: [float('b')] }))).toBe('b')
  })

  it('takes its turn with the others where there is no room for windows', () => {
    const lifted = floatTab(group('ab'), float('b'))
    expect(getTabColumns(lifted, 'a', { width: 600 })?.[0].strip).toEqual(['a', 'b'])
  })

  it('no longer floats once laid beside another, separated or closed', () => {
    const lifted = setTabSmall(floatTab(group('abc'), float('c')), 'c', true)
    const [placed] = placeTabBeside([lifted], { tabId: 'c', besideTabId: 'a', side: 'right' })!
    expect(laid(placed)).toBe('a|c|b')
    expect(separateTab([lifted], 'c')[0].tables).toEqual([
      { id: 't', cols: group('ab').tables![0].cols },
    ])
    const closed = pruneTabTables({ ...lifted, tabs: lifted.tabs.slice(0, 2) })
    expect(closed.tables![0].floats).toBeUndefined()
    expect(closed.tables![0].small).toBeUndefined()
  })

  it('leaves the fourth column free for another', () => {
    const lifted = floatTab(group('abcd'), float('d'))
    const more = { ...lifted, tabs: [...lifted.tabs, { ...lifted.tabs[0], id: 'e' }] }
    const [placed] = placeTabBeside([more], { tabId: 'e', besideTabId: 'c', side: 'right' })!
    expect(laid(placed)).toBe('a|b|c|e')
  })

  it('keeps the share of its column while the others are resized', () => {
    const lifted = floatTab(group('abc'), float('b'))
    const [resized] = resizeTabTable([lifted], 't', [0.6, 0.4])
    expect(resized.tables![0].cols.map(({ w }) => w)).toEqual([0.6, 0.5, 0.4])
  })
})

describe('windows', () => {
  it('stay inside the reader', () => {
    expect(keepInReader({ left: -50, top: 2000, width: 100, height: 100 }, reader)).toEqual({
      left: 8,
      top: 652,
      width: 320,
      height: 240,
    })
    const frame = { left: 300, top: 90, width: 480, height: 450 }
    expect(getFloatFrame(toTabFloat('a', frame, reader), reader)).toEqual(frame)
  })

  it('keep the opposite edges still while one is dragged', () => {
    const frame = { left: 300, top: 90, width: 480, height: 450 }
    expect(resizeWindow(frame, { x: -1, y: 0 }, { x: 900, y: 40 }, reader)).toEqual({
      ...frame,
      left: 460,
      width: 320,
    })
    expect(resizeWindow(frame, { x: 1, y: 1 }, { x: 5000, y: 20 }, reader)).toEqual({
      ...frame,
      width: 892,
      height: 470,
    })
  })

  it('open over the column of their Tab, beside the windows already there', () => {
    const column = { left: 800, top: 0, width: 400, height: 900 }
    const first = getFirstWindow(column, [], reader)
    expect(first).toEqual({ left: 792, top: 56, width: 400, height: 558 })
    const second = getFirstWindow({ ...column, left: 400, width: 800 }, [first], reader)
    expect(second.left + second.width).toBeLessThan(first.left)
    // Without any room left, a little further
    const third = getFirstWindow(
      column,
      [first, second, { ...first, left: 8, width: 1180 }],
      reader
    )
    expect(third.left).not.toBe(first.left)
  })
})
