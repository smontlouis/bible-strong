import { createStore } from 'jotai/vanilla'
import { createTabBeside } from '~features/app-switcher/arrangements'
import { addTabUndoAtom, lastTabUndoAtom, undoTabsAtom } from '~features/app-switcher/utils/tabUndo'
import {
  activeGroupIdAtom,
  addNewTabBesideAtom,
  behindEnlargedAtom,
  cachedTabIdsAtom,
  chaptersOnScreenAtom,
  enlargedTabIdAtom,
  fillNewTabAtom,
  followInActiveGroupAtom,
  getDefaultBibleTab,
  leaveTabTableAtom,
  placeTabBesideAtom,
  pressWordAtom,
  putTabAwayAtom,
  readerHeightAtom,
  readerWidthAtom,
  selectTabAtom,
  sideBySideTabsAtom,
  tabGroupsAtom,
  type BibleTab,
  type TabGroup,
  type TabItem,
} from '../tabs'
import { switchGroupAtom } from '../tabGroups'
import { createTabGroupsSyncQueue } from '../tabGroupsSyncQueue'

jest.mock('~helpers/firestoreSubcollections', () => ({}))
jest.mock('~helpers/storage', () => ({ storage: { getString: jest.fn(), set: jest.fn() } }))
jest.mock('~helpers/atomWithAsyncStorage', () => ({
  __esModule: true,
  default: (_key: string, initial: unknown) => jest.requireActual('jotai/vanilla').atom(initial),
}))
jest.mock('~helpers/languageUtils', () => ({ getDefaultBibleVersion: () => 'LSG' }))
jest.mock('~helpers/bibleCoverage', () => ({}))
jest.mock('~helpers/bibleTabVersionSelection', () => ({}))
jest.mock('~helpers/agentObservability', () => ({ appLogger: {} }))
jest.mock('~helpers/biblesDb', () => ({}))
jest.mock('~helpers/bibleVersions', () => ({ versions: {}, getBibleVersionCanonId: () => 'x' }))
jest.mock('~helpers/verseToReference', () => ({ __esModule: true, default: () => 'Jean 6' }))
jest.mock('~i18n', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'fr' },
  getLanguage: () => 'fr',
  getAppResourceLanguage: () => 'fr',
}))

const john: BibleTab = {
  ...getDefaultBibleTab('LSG'),
  id: 'john',
  title: 'Jean 6',
  data: {
    ...getDefaultBibleTab('LSG').data,
    selectedBook: { Numero: 43, Nom: 'Jean', Chapitres: 21 },
    selectedChapter: 6,
    selectedVerses: { '43-6-5': true },
  },
}
const tab = (id: string, type: TabItem['type'] = 'notes') =>
  ({ id, type, title: id, data: {}, isRemovable: true }) as TabItem

const setup = (tabs: TabItem[], cols?: string[][]) => {
  const store = createStore()
  const group: TabGroup = {
    id: 'g',
    name: 'g',
    isDefault: true,
    tabs,
    activeTabIndex: 0,
    createdAt: 1,
    updatedAt: 1,
    ...(cols && { tables: [{ id: 't', cols: cols.map(ids => ({ w: 1, tabs: ids })) }] }),
  }
  store.set(tabGroupsAtom, [group])
  store.set(activeGroupIdAtom, 'g')
  store.set(sideBySideTabsAtom, true)
  store.set(readerWidthAtom, 1200)
  store.set(readerHeightAtom, 800)
  const read = () => store.get(tabGroupsAtom)[0]
  const getColumns = () => read().tables?.[0]?.cols.map(column => column.tabs.join('+'))
  return { store, read, getColumns }
}

describe('a new tab beside others', () => {
  it('opens at the right of those on screen, and becomes what is chosen in it, linked', () => {
    const { store, read, getColumns } = setup([john, tab('b'), tab('alone')], [['john'], ['b']])
    store.set(addNewTabBesideAtom)
    const newTab = read().tabs[read().activeTabIndex]
    expect(newTab.type).toBe('new')
    expect(getColumns()).toEqual(['john', 'b', newTab.id])

    store.set(fillNewTabAtom, { tabId: newTab.id, tab: createTabBeside('commentary', john) })
    const filled = read().tabs.find(({ id }) => id === newTab.id)
    // The verse selected in the text
    expect(filled).toMatchObject({ type: 'commentary', data: { verse: '43-6-5', version: 'LSG' } })
    expect(read().tables![0].off ?? []).toEqual([])
    expect(getColumns()).toEqual(['john', 'b', newTab.id])
  })

  it('makes of a second Bible another version of the same chapter', () => {
    const { data } = createTabBeside('bible', john) as BibleTab
    expect(data.selectedVersion).not.toBe('LSG')
    expect([data.selectedBook.Numero, data.selectedChapter]).toEqual([43, 6])
  })
})

it('brings tabs back one action after another, without those already back', () => {
  const { store, read, getColumns } = setup([john, tab('b'), tab('c')], [['john'], ['b'], ['c']])
  const goBackDown = jest.fn()
  const leave = (id: string) => {
    const before = read()
    store.set(leaveTabTableAtom, id)
    store.set(addTabUndoAtom, { message: id, before, tabIds: [id], goBackDown })
  }
  leave('b')
  leave('c')
  expect(getColumns()).toBeUndefined()
  expect(store.get(lastTabUndoAtom)?.message).toBe('c')
  store.set(undoTabsAtom)
  expect(getColumns()).toEqual(['john', 'c'])
  store.set(undoTabsAtom)
  expect(getColumns()).toEqual(['john', 'b', 'c'])
  expect(goBackDown).toHaveBeenCalledTimes(2)
  expect(store.get(lastTabUndoAtom)).toBeUndefined()

  leave('b')
  store.set(placeTabBesideAtom, { tabId: 'b', besideTabId: 'john', side: 'left' })
  expect(store.get(lastTabUndoAtom)).toBeUndefined()
})

it('names what is behind the tab shown alone', () => {
  const { store } = setup([john, tab('b'), tab('c')], [['john'], ['b'], ['c']])
  expect(store.get(behindEnlargedAtom)).toEqual([])
  store.set(enlargedTabIdAtom, 'john')
  expect(store.get(behindEnlargedAtom)).toEqual(['b', 'c'])
})

it('knows which chapters are on screen', () => {
  const { store } = setup([john, tab('b')], [['john'], ['b']])
  expect(store.get(chaptersOnScreenAtom)).toEqual(['43-6-LSG'])
  store.set(selectTabAtom, 'b')
  store.set(enlargedTabIdAtom, 'b')
  expect(store.get(chaptersOnScreenAtom)).toEqual([])
})

it('keeps the pages laid together, whatever their number', () => {
  const ids = ['b', 'c', 'd', 'e', 'f', 'h', 'i']
  const { store } = setup(
    [john, ...ids.map(id => tab(id))],
    [
      ['john', 'b'],
      ['c', 'd'],
      ['e', 'f'],
    ]
  )
  for (const id of ['b', 'c', 'd', 'e', 'f', 'john', 'h', 'c']) store.set(selectTabAtom, id)
  expect(store.get(cachedTabIdsAtom)).toEqual(
    expect.arrayContaining(['john', 'b', 'c', 'd', 'e', 'f'])
  )
  // A press on a row of the sidebar
  store.set(switchGroupAtom, 'g')
  expect(store.get(cachedTabIdsAtom)).toEqual(expect.arrayContaining(['john', 'b']))
})

it('says a word is shown only when a Strong tab on screen shows it', () => {
  const { store } = setup([john, tab('s', 'strong')], [['john'], ['s']])
  const press = () =>
    store.set(pressWordAtom, {
      selection: {} as never,
      word: { identityCode: 'G26' } as never,
    })
  expect(press()).toBe(true)
  store.set(putTabAwayAtom, 's')
  expect(press()).toBe(false)
})

it('keeps a chain cut when a tab changes side', () => {
  const commentary = { ...createTabBeside('commentary', john), id: 'co' } as TabItem
  const { store, read, getColumns } = setup([john, commentary], [['john'], ['co']])
  store.set(tabGroupsAtom, ([group]) => [
    { ...group, tables: group.tables!.map(table => ({ ...table, off: ['co'] })) },
  ])
  store.set(placeTabBesideAtom, { tabId: 'co', besideTabId: 'john', side: 'left' })
  expect(getColumns()).toEqual(['co', 'john'])
  expect(read().tables![0].off).toEqual(['co'])
})

it('does not send back what follows from a change of another device', () => {
  const { store, read } = setup([john, tab('b')], [['john'], ['b']])
  const queue = createTabGroupsSyncQueue(store.get(tabGroupsAtom), async () => {})
  store.set(tabGroupsAtom, queue.applyRemote([{ ...read(), updatedAt: 5 }], new Set()))
  const rename = (group: TabGroup) => ({
    ...group,
    tabs: group.tabs.map(item => ({ ...item, title: `${item.title}!` })),
  })
  store.set(followInActiveGroupAtom, rename)
  expect(read().tabs[0].title).toBe('Jean 6!')
  expect(queue.recordLocal(store.get(tabGroupsAtom)).size).toBe(0)
  // A change made here goes out
  store.set(tabGroupsAtom, ([group]) => [rename(group)])
  expect(queue.recordLocal(store.get(tabGroupsAtom)).size).toBe(1)
})
