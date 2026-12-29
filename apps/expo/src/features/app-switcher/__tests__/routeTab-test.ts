import { getDefaultBibleTab, type TabGroup } from '~state/tabs'
import { createArrangement, openArrangement } from '../arrangements'
import { createRouteTab, findSameTab } from '../routeTab'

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

describe('createRouteTab', () => {
  it('makes a tab of what the side panel shows', () => {
    const types = [
      { pathname: '/strong/G2316', params: { code: 'G2316' } },
      { pathname: '/note', params: { noteId: 'n1' } },
      { pathname: '/edit-study', params: { studyId: 's1' } },
      {
        pathname: '/passage-resources',
        params: { resourceType: 'commentary', selectedVerses: JSON.stringify({ '43-6-1': true }) },
      },
      {
        pathname: '/passage-resources',
        params: { resourceType: 'compare', selectedVerses: JSON.stringify({ '43-6-1': true }) },
      },
      { pathname: '/bible/LSG/jean/6' },
    ].map(route => createRouteTab(route)?.type)
    expect(types).toEqual(['strong', 'notes', 'study', 'commentary', 'compare', 'bible'])
  })

  it('leaves the pages no tab can show, and a note not written yet', () => {
    expect(createRouteTab({ pathname: '/note' })).toBeUndefined()
    expect(createRouteTab({ pathname: '/strong/G2316/concordance' })).toBeUndefined()
    expect(createRouteTab({ pathname: '/settings' })).toBeUndefined()
  })

  it('finds the tab that shows it already', () => {
    const note = createRouteTab({ pathname: '/note', params: { noteId: 'n1' } })!
    const same = createRouteTab({ pathname: '/note', params: { noteId: 'n1' } })!
    const next = createRouteTab({ pathname: '/note', params: { noteId: 'n2' } })!
    expect(findSameTab([note], same)).toBe(note)
    expect(findSameTab([note], next)).toBeUndefined()
  })
})

describe('arrangements', () => {
  it('opens its tabs side by side in the place of the new tab, on the passage last read', () => {
    const read = getDefaultBibleTab('KJV')
    read.data.selectedChapter = 3
    const group = {
      id: 'g',
      tabs: [read, { id: 'new', type: 'new', title: '', data: {}, isRemovable: true }],
      activeTabIndex: 1,
    } as unknown as TabGroup
    const tabs = createArrangement('sermon', read)
    const opened = openArrangement(group, 'new', tabs)
    expect(opened.tabs.map(tab => tab.type)).toEqual(['bible', 'bible', 'commentary', 'study'])
    expect(opened.tabs[opened.activeTabIndex].id).toBe(tabs[0].id)
    expect(opened.tables![0].cols.map(column => column.tabs)).toEqual(tabs.map(tab => [tab.id]))
    expect(tabs[1].data).toMatchObject({ verse: '1-3-1', version: 'KJV' })
  })
})
