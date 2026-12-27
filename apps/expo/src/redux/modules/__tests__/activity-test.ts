import reducer, {
  clearActivityJournal,
  receiveActivityYear,
  recordActivity,
  recordElsewhere,
  recordFirstDate,
} from '../activity'
import { USER_LOGOUT } from '../user'

// The user module pulls in the app's runtime: the same mocks as the plan's test.
jest.mock('react-native', () => ({
  Appearance: {
    getColorScheme: jest.fn(() => 'light'),
  },
}))

// Mock expo-file-system
jest.mock('expo-file-system/legacy', () => ({}))
jest.mock('expo-file-system', () => ({}))

// Mock expo-sqlite
jest.mock('expo-sqlite', () => ({}))

// Mock bibleVersions and databases to avoid deep import chains
jest.mock('~helpers/bibleVersions', () => ({
  versions: {},
  getIfVersionNeedsUpdate: jest.fn(),
}))

jest.mock('~helpers/databases', () => ({
  databases: {},
  getIfDatabaseNeedsUpdate: jest.fn(),
}))

// Mock modules before importing reducer
jest.mock('~helpers/firebase', () => ({
  firebaseDb: {},
  increment: {},
  collection: jest.fn(),
  doc: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  updateDoc: jest.fn(),
}))

jest.mock('~state/tabs', () => ({
  tabGroupsAtom: {},
}))

jest.mock('jotai/vanilla', () => ({
  getDefaultStore: jest.fn(() => ({
    set: jest.fn(),
  })),
}))

jest.mock('~i18n', () => ({
  getLanguage: jest.fn(() => 'fr'),
}))

jest.mock('~helpers/languageUtils', () => ({
  getDefaultBibleVersion: jest.fn(() => 'LSG'),
}))

// Mock theme imports
jest.mock('~themes/colors', () => ({ primary: '#000' }))
jest.mock('~themes/darkColors', () => ({ primary: '#111' }))
jest.mock('~themes/blackColors', () => ({ primary: '#222' }))
jest.mock('~themes/sepiaColors', () => ({ primary: '#333' }))
jest.mock('~themes/natureColors', () => ({ primary: '#444' }))
jest.mock('~themes/sunsetColors', () => ({ primary: '#555' }))
jest.mock('~themes/mauveColors', () => ({ primary: '#666' }))
jest.mock('~themes/nightColors', () => ({ primary: '#777' }))

const initial = reducer(undefined, { type: 'init' })

describe('activity', () => {
  it('records an entry in the year of its date', () => {
    const state = reducer(
      initial,
      recordActivity({ date: '2026-12-12', kind: 'audio', chapter: '19-23' })
    )
    expect(state.journal).toEqual({
      2026: {
        days: { '2026-12-12': { audio: true } },
        chapters: { '19-23': { '2026-12-12': true } },
        plans: {},
      },
    })
    expect(reducer(state, recordActivity({ date: '2026-12-12', kind: 'audio' }))).toBe(state)
  })

  it('merges the account into the journal without taking anything away', () => {
    const local = reducer(initial, recordActivity({ date: '2026-12-12', kind: 'meditation' }))
    const state = reducer(
      local,
      receiveActivityYear({
        year: '2026',
        data: {
          days: { '2026-12-11': { read: true } },
          chapters: { '1-1': { '2026-12-11': true } },
          plans: {},
        },
      })
    )
    expect(state.journal['2026'].days).toEqual({
      '2026-12-11': { read: true },
      '2026-12-12': { meditation: true },
    })
    expect(state.journal['2026'].chapters).toEqual({ '1-1': { '2026-12-11': true } })
  })

  it('refuses a malformed date and empties at logout', () => {
    expect(reducer(initial, recordActivity({ date: '12/12/2026', kind: 'read' }))).toBe(initial)
    const state = reducer(initial, recordActivity({ date: '2026-12-12', kind: 'read' }))
    expect(reducer(state, { type: USER_LOGOUT }).journal).toEqual({})
  })

  it('empties on request', () => {
    const state = reducer(initial, recordActivity({ date: '2026-12-12', kind: 'read' }))
    expect(state.journal['2026'].days['2026-12-12']).toEqual({ read: true })
    expect(reducer(state, clearActivityJournal()).journal).toEqual({})
  })

  it('takes the account year in its place once it was emptied on another device', () => {
    const state = reducer(initial, recordActivity({ date: '2026-12-12', kind: 'read' }))
    const emptied = reducer(
      state,
      receiveActivityYear({
        year: '2026',
        data: { days: {}, chapters: {}, plans: {}, clearedAt: '2026-12-13T10:00:00.000Z' },
      })
    )
    expect(emptied.journal['2026'].days).toEqual({})
    // The same time again changes nothing: what was read since is merged as usual.
    const read = reducer(emptied, recordActivity({ date: '2026-12-14', kind: 'read' }))
    const again = reducer(
      read,
      receiveActivityYear({
        year: '2026',
        data: { days: {}, chapters: {}, plans: {}, clearedAt: '2026-12-13T10:00:00.000Z' },
      })
    )
    expect(again.journal['2026'].days).toEqual({ '2026-12-14': { read: true } })
  })

  it('keeps a level reached long ago in the year it names', () => {
    const state = reducer(
      initial,
      recordFirstDate({ field: 'steps', key: 'keep:1', date: '2019-02-02', year: '2026' })
    )
    expect(state.journal['2026'].steps).toEqual({ 'keep:1': '2019-02-02' })
    expect(state.journal['2019']).toBeUndefined()
  })

  it('marks chapters read elsewhere and takes them back', () => {
    const change = (chapter: string, read: boolean) => ({
      year: '2026',
      chapter,
      when: '2026-12-12',
      read,
    })
    const state = reducer(
      initial,
      recordElsewhere({
        changes: [change('43-3', true), change('43-4', true)],
        at: '2026-12-12T10:00:00.000Z',
      })
    )
    const back = reducer(
      state,
      recordElsewhere({ changes: [change('43-3', false)], at: '2026-12-12T11:00:00.000Z' })
    )
    expect(back.journal['2026']).toEqual({
      days: {},
      chapters: {},
      plans: {},
      elsewhere: {
        '43-3': { '2026-12-12': { read: false, at: '2026-12-12T11:00:00.000Z' } },
        '43-4': { '2026-12-12': { read: true, at: '2026-12-12T10:00:00.000Z' } },
      },
    })
  })
})
