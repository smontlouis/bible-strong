import { getDefaultBibleTab, type TabGroup } from '~state/tabs'
import { createArrangement, openArrangement } from '../arrangements'
import { createRouteTab, createShownTextTab, findSameTab } from '../routeTab'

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

describe('createShownTextTab', () => {
  it('keeps the text as it stands, named after its passage, free of any plan', () => {
    const shown = getDefaultBibleTab('KJV')
    shown.data.selectedChapter = 3
    shown.data.selectedVerses = { '1-3-1': true }
    const kept = createShownTextTab(shown)
    expect(kept.id).not.toBe(shown.id)
    expect(kept.data).toMatchObject({ selectedVersion: 'KJV', selectedChapter: 3 })
    expect(kept.data.selectedVerses).toEqual({})
    expect(kept.title).toContain('3')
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
    const columns = createArrangement('sermon', read)
    const [[text, commentary], [study]] = columns.map(column => column.tabs)
    const opened = openArrangement(group, 'new', columns)
    expect(opened.tabs.map(tab => tab.type)).toEqual(['bible', 'bible', 'commentary', 'study'])
    expect(opened.tabs[opened.activeTabIndex].id).toBe(text.id)
    expect(opened.tables![0].cols).toEqual([
      { w: 1, tabs: [text.id, commentary.id] },
      { w: 1, tabs: [study.id] },
    ])
    expect(commentary.data).toMatchObject({ verse: '1-3-1', version: 'KJV' })
  })

  it('opens one text without a table', () => {
    const group = {
      id: 'g',
      tabs: [{ id: 'new', type: 'new', title: '', data: {}, isRemovable: true }],
      activeTabIndex: 0,
    } as unknown as TabGroup
    const opened = openArrangement(group, 'new', createArrangement('read'))
    expect(opened.tabs.map(tab => tab.type)).toEqual(['bible'])
    expect(opened.tables).toBeUndefined()
  })

  it('puts another version beside the one read: the one last in parallel, else a known one', () => {
    const read = getDefaultBibleTab('KJV')
    const getVersions = (parallelVersions?: string[]) =>
      createArrangement('twoBibles', read, parallelVersions as never).map(
        ({ tabs: [tab] }) => (tab as typeof read).data.selectedVersion
      )
    expect(getVersions(['KJV', 'NKJV'])).toEqual(['KJV', 'NKJV'])
    const [version, other] = getVersions()
    expect(version).toBe('KJV')
    expect(other).not.toBe('KJV')
  })
})
