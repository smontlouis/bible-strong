import {
  addTabToGroup,
  clampTabIndex,
  createTabWorkspaceController,
  createTabGroup,
  deleteTabGroup,
  keepLocalTabGroupsState,
  moveTabToGroup,
  reorderTabGroups,
  switchTabGroup,
  updateTabGroupActiveIndex,
  updateTabGroupTabs,
} from '../tabWorkspace'
import type { TabGroup, TabItem } from '../tabs'

const makeTab = (id: string): TabItem => ({
  id,
  title: id,
  isRemovable: true,
  type: 'new',
  data: {},
})

const makeGroup = (id: string, tabs: TabItem[], activeTabIndex = 0): TabGroup => ({
  id,
  name: id,
  isDefault: id === 'default',
  tabs,
  activeTabIndex,
  createdAt: 0,
  updatedAt: 0,
})

describe('tabWorkspace', () => {
  it('clamps active tab indexes into the available tab range', () => {
    expect(clampTabIndex(-1, 3)).toBe(0)
    expect(clampTabIndex(9, 3)).toBe(2)
    expect(clampTabIndex(1, 3)).toBe(1)
    expect(clampTabIndex(1, 0)).toBe(0)
  })

  it('updates tabs for one group and clamps its active index', () => {
    const groups = [
      makeGroup('default', [makeTab('a'), makeTab('b')], 1),
      makeGroup('other', [makeTab('c')], 0),
    ]

    const next = updateTabGroupTabs(groups, 'default', [makeTab('a')])

    expect(next[0].tabs).toHaveLength(1)
    expect(next[0].activeTabIndex).toBe(0)
    expect(next[1]).toBe(groups[1])
  })

  it('updates the active index for one group', () => {
    const groups = [makeGroup('default', [makeTab('a'), makeTab('b')], 0)]

    const next = updateTabGroupActiveIndex(groups, 'default', 5)

    expect(next[0].activeTabIndex).toBe(1)
  })

  it('creates a group when the max group limit is not reached', () => {
    const groups = [makeGroup('default', [makeTab('a')])]
    const newGroup = makeGroup('other', [makeTab('b')])

    const result = createTabGroup(groups, newGroup, 2)

    expect(result.ok).toBe(true)
    expect(result.value).toBe('other')
    expect(result.groups).toEqual([...groups, newGroup])
  })

  it('refuses to create a group after the max group limit is reached', () => {
    const groups = [makeGroup('default', [makeTab('a')])]
    const newGroup = makeGroup('other', [makeTab('b')])

    const result = createTabGroup(groups, newGroup, 1)

    expect(result.ok).toBe(false)
    expect(result.groups).toBe(groups)
  })

  it('switches group by clearing cached tab ids and returning the active group id', () => {
    const groups = [makeGroup('default', [makeTab('a')]), makeGroup('other', [makeTab('b')])]

    const result = switchTabGroup(groups, 'other')

    expect(result.ok).toBe(true)
    expect(result.value).toBe('other')
    expect(result.cacheTabIds).toEqual([])
    expect(result.groups).toBe(groups)
  })

  it('keeps the pages of the group already active', () => {
    const groups = [makeGroup('default', [makeTab('a'), makeTab('b')])]
    const active = { groupId: 'default', cacheTabIds: ['a', 'b'] }
    expect(switchTabGroup(groups, 'default', active).cacheTabIds).toEqual(['a', 'b'])
  })

  it('deletes non-default groups and removes their tabs from cache', () => {
    const groups = [
      makeGroup('default', [makeTab('a')]),
      makeGroup('other', [makeTab('b'), makeTab('c')]),
    ]

    const result = deleteTabGroup(groups, 'other', ['a', 'b', 'c'])

    expect(result.ok).toBe(true)
    expect(result.groups.map(group => group.id)).toEqual(['default'])
    expect(result.cacheTabIds).toEqual(['a'])
  })

  it('refuses to delete the default group', () => {
    const groups = [makeGroup('default', [makeTab('a')])]

    const result = deleteTabGroup(groups, 'default', ['a'])

    expect(result.ok).toBe(false)
    expect(result.groups).toBe(groups)
    expect(result.cacheTabIds).toEqual(['a'])
  })

  it('adds a tab to a group and activates it', () => {
    const groups = [makeGroup('default', [makeTab('a')], 0)]

    const result = addTabToGroup(groups, 'default', makeTab('b'), 10)

    expect(result.ok).toBe(true)
    expect(result.groups[0].tabs.map(tab => tab.id)).toEqual(['a', 'b'])
    expect(result.groups[0].activeTabIndex).toBe(1)
    expect(result.groups[0].updatedAt).toBe(10)
  })

  it('moves a tab to another group and removes it from cache', () => {
    const groups = [
      makeGroup('default', [makeTab('a'), makeTab('b')], 1),
      makeGroup('other', [makeTab('c')], 0),
    ]

    const result = moveTabToGroup(groups, {
      tabId: 'b',
      fromGroupId: 'default',
      toGroupId: 'other',
      cacheTabIds: ['a', 'b'],
      updatedAt: 10,
    })

    expect(result.ok).toBe(true)
    expect(result.cacheTabIds).toEqual(['a'])
    expect(result.groups[0].tabs.map(tab => tab.id)).toEqual(['a'])
    expect(result.groups[0].activeTabIndex).toBe(0)
    expect(result.groups[1].tabs.map(tab => tab.id)).toEqual(['c', 'b'])
    expect(result.groups[1].activeTabIndex).toBe(1)
  })

  it('keeps active index clamped when moving the last tab out of a group', () => {
    const groups = [makeGroup('default', [makeTab('a')], 0), makeGroup('other', [makeTab('b')], 0)]

    const result = moveTabToGroup(groups, {
      tabId: 'a',
      fromGroupId: 'default',
      toGroupId: 'other',
      cacheTabIds: [],
    })

    expect(result.ok).toBe(true)
    expect(result.groups[0].tabs).toEqual([])
    expect(result.groups[0].activeTabIndex).toBe(0)
  })

  it('reorders groups by index', () => {
    const groups = [
      makeGroup('default', [makeTab('a')]),
      makeGroup('second', [makeTab('b')]),
      makeGroup('third', [makeTab('c')]),
    ]

    const result = reorderTabGroups(groups, 0, 2)

    expect(result.ok).toBe(true)
    expect(result.groups.map(group => group.id)).toEqual(['second', 'third', 'default'])
    expect(result.groups.map(group => group.sortOrder)).toEqual([0, 1, 2])
  })

  it('owns persistence, cache eviction, activation, and cleanup through its adapter', () => {
    let groups = [makeGroup('default', [makeTab('a')]), makeGroup('other', [makeTab('b')])]
    let cachedTabIds = ['a', 'b']
    let activeGroupId = 'default'
    const cleaned: string[] = []
    const workspace = createTabWorkspaceController(
      {
        readGroups: () => groups,
        writeGroups: value => {
          groups = value
        },
        readCachedTabIds: () => cachedTabIds,
        writeCachedTabIds: value => {
          cachedTabIds = value
        },
        readActiveGroupId: () => activeGroupId,
        writeActiveGroupId: value => {
          activeGroupId = value
        },
        cleanupGroup: id => cleaned.push(id),
        createGroupId: () => 'created',
        now: () => 10,
        warn: jest.fn(),
      },
      3
    )

    expect(workspace.createGroup({ name: 'Empty group', color: '#123456' })).toBe('created')
    expect(groups.find(group => group.id === 'created')).toMatchObject({
      tabs: [],
      activeTabIndex: 0,
    })
    expect(workspace.switchGroup('created')).toBe(true)
    expect(activeGroupId).toBe('created')
    expect(cachedTabIds).toEqual([])

    const firstTab = makeTab('first')
    const added = addTabToGroup(groups, 'created', firstTab)
    expect(added.ok).toBe(true)
    expect(added.groups.find(group => group.id === 'created')).toMatchObject({
      tabs: [firstTab],
      activeTabIndex: 0,
    })
    expect(workspace.deleteGroup('created')).toBe(true)
    expect(cleaned).toEqual(['created'])
    cleaned.length = 0

    expect(workspace.switchGroup('other')).toBe(true)
    expect(activeGroupId).toBe('other')
    expect(cachedTabIds).toEqual([])

    cachedTabIds = ['a', 'b']
    expect(workspace.deleteGroup('other')).toBe(true)
    expect(groups.map(group => group.id)).toEqual(['default'])
    expect(cachedTabIds).toEqual(['a'])
    expect(cleaned).toEqual(['other'])
  })

  it('follows the Tabs another page wrote and keeps the state of this page', () => {
    const bible = (id: string, selectedVerses: Record<string, true>, previewUri?: string) =>
      ({
        id,
        title: id,
        isRemovable: true,
        type: 'bible',
        previewUri,
        data: { selectedVerses, parallelVersions: [] },
      }) as unknown as TabItem
    const current = [
      makeGroup('default', [makeTab('a'), bible('b', { '1-1-1': true }, 'data:b')], 1),
    ]
    // The other page opened a Tab in front, selected another verse, and created a group.
    const written = [
      makeGroup('default', [makeTab('new'), makeTab('a'), bible('b', { '1-1-2': true })], 0),
      makeGroup('other', [makeTab('c'), makeTab('d')], 1),
    ]

    const kept = keepLocalTabGroupsState(written, current)

    expect(kept.map(group => group.tabs.map(tab => tab.id))).toEqual([
      ['new', 'a', 'b'],
      ['c', 'd'],
    ])
    expect(kept[0]).toMatchObject({ activeTabIndex: 2 })
    expect(kept[0]!.tabs[2]).toMatchObject({
      previewUri: 'data:b',
      data: { selectedVerses: { '1-1-1': true } },
    })
    expect(kept[1]).toMatchObject({ activeTabIndex: 0 })
  })

  it('keeps a group this page changed after the version the other page wrote', () => {
    const current = [{ ...makeGroup('default', [makeTab('a')]), updatedAt: 20 }]
    // The other page writes a Firestore snapshot older than this page's close of a Tab.
    const written = [{ ...makeGroup('default', [makeTab('a'), makeTab('closed')]), updatedAt: 10 }]

    expect(keepLocalTabGroupsState(written, current)).toEqual(current)
  })

  it('keeps the position of an active Tab the other page closed', () => {
    const current = [makeGroup('default', [makeTab('a'), makeTab('b'), makeTab('c')], 2)]
    const written = [makeGroup('default', [makeTab('a'), makeTab('b')], 0)]

    expect(keepLocalTabGroupsState(written, current)[0]).toMatchObject({ activeTabIndex: 1 })
  })
})
