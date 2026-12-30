import { createStore } from 'jotai/vanilla'
import { chooseInList, getTabList, isListTab, showList } from '../tabLists'
import {
  chooseInListAtom,
  showTabListAtom,
  tabGroupsAtom,
  tabsAtom,
  type TabGroup,
  type TabItem,
} from '../tabs'

jest.mock('~helpers/biblesDb', () => ({}))
jest.mock('~helpers/bibleVersions', () => ({ versions: { LSG: {}, KJV: {} } }))
jest.mock('~helpers/storage', () => ({
  storage: { getString: () => undefined, set: () => {} },
}))
jest.mock('~i18n', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
  getLanguage: () => 'fr',
  getAppResourceLanguage: () => 'fr',
}))

const tab = (id: string, type: TabItem['type'], data: object = {}) =>
  ({ id, type, title: id, isRemovable: true, data }) as TabItem

describe('lists in a tab', () => {
  it('tells a list from an entry of it', () => {
    expect(isListTab(tab('a', 'study'))).toBe(true)
    expect(isListTab(tab('a', 'study', { studyId: 's' }))).toBe(false)
    expect(getTabList(tab('a', 'study', { studyId: 's' }))).toBe('study')
    expect(getTabList(tab('a', 'commentary-resource', { book: 43 }))).toBe('commentary')
    expect(isListTab(tab('a', 'timeline'))).toBe(false)
  })

  it('puts the entry chosen in the same tab, and nothing else', () => {
    const list = tab('list', 'strong')
    const word = tab('word', 'strong', { reference: '3056', book: 40 })
    expect(chooseInList(list, word)).toEqual({ ...word, id: 'list' })
    expect(chooseInList(list, tab('note', 'notes', { noteId: 'n' }))).toBeUndefined()
    // Already on an entry, a word named in it opens beside.
    expect(chooseInList(word, word)).toBeUndefined()
  })

  it('keeps a commentary on the verses listed, when it speaks of them', () => {
    const entry = tab('x', 'commentary-resource', { projectionId: 'p', book: 43, chapter: 6 })
    const list = tab('list', 'commentary', { verse: '43-6-1', version: 'LSG' })
    expect(chooseInList(list, entry, true)).toMatchObject({
      id: 'list',
      type: 'commentary-resource',
      data: { projectionId: 'p', verseKeys: ['43-6-1'], version: 'LSG' },
    })
    expect(chooseInList(list, entry)?.data).toEqual(entry.data)
    const chapter = tab('list', 'commentary', { verse: '43-6-1', verses: [] })
    expect(chooseInList(chapter, entry, true)?.data).toEqual(entry.data)
  })

  it('goes back to the commentaries of the text followed, else of the passage read', () => {
    const entry = tab('a', 'commentary-resource', {
      projectionId: 'p',
      book: 43,
      chapter: 6,
      verseKeys: ['43-6-1'],
      version: 'LSG',
    })
    expect(showList(entry)).toMatchObject({ type: 'commentary', data: { verse: '43-6-1' } })
    const place = { book: 43, chapter: 6, verse: 4, version: 'LSG' as const }
    expect(showList(entry, place).data).toEqual({ verse: '43-6-1', verses: [], version: 'LSG' })
    expect(showList(entry, { ...place, selection: { '43-6-4': true } }).data).toEqual({
      verse: '43-6-4',
      version: 'LSG',
    })
  })

  it('finds a list again as it was left', () => {
    const store = createStore()
    const list = tab('a', 'dictionary', { directory: false, work: 'westphal' })
    const group = { ...store.get(tabGroupsAtom)[0], tabs: [list], activeTabIndex: 0 } as TabGroup
    store.set(tabGroupsAtom, [group])
    store.set(
      chooseInListAtom,
      chooseInList(list, tab('b', 'dictionary', { word: 'abel', work: 'bost' }))!
    )
    expect(store.get(tabsAtom)[0]).toMatchObject({ id: 'a', data: { word: 'abel' } })
    store.set(showTabListAtom, 'a')
    expect(store.get(tabsAtom)[0]).toMatchObject({ id: 'a', data: list.data })
  })
})
