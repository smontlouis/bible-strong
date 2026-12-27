import type { Action } from '@reduxjs/toolkit'
import { setDoc } from '~helpers/firebase'
import { setAccountMigrationWriteScope } from '~state/migration'
import firestoreMiddleware from '../firestoreMiddleware'
import activityReducer, { recordActivity, recordElsewhere } from '../modules/activity'
jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  Appearance: { getColorScheme: jest.fn(() => 'light') },
}))
jest.mock('expo-file-system/legacy', () => ({}))
jest.mock('expo-file-system', () => ({}))
jest.mock('expo-sqlite', () => ({}))
jest.mock('~helpers/bibleVersions', () => ({ versions: {}, getIfVersionNeedsUpdate: jest.fn() }))
jest.mock('~helpers/databases', () => ({ databases: {}, getIfDatabaseNeedsUpdate: jest.fn() }))
jest.mock('~state/tabs', () => ({ tabGroupsAtom: {} }))
jest.mock('~i18n', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
  getLanguage: jest.fn(() => 'fr'),
}))
jest.mock('~helpers/languageUtils', () => ({ getDefaultBibleVersion: jest.fn(() => 'LSG') }))
jest.mock('~themes/colors', () => ({ primary: '#000' }))
jest.mock('~themes/darkColors', () => ({ primary: '#111' }))
jest.mock('~themes/blackColors', () => ({ primary: '#222' }))
jest.mock('~themes/sepiaColors', () => ({ primary: '#333' }))
jest.mock('~themes/natureColors', () => ({ primary: '#444' }))
jest.mock('~themes/sunsetColors', () => ({ primary: '#555' }))
jest.mock('~themes/mauveColors', () => ({ primary: '#666' }))
jest.mock('~themes/nightColors', () => ({ primary: '#777' }))

const mockDeleteField = { _type: 'delete', isEqual: (other: unknown) => other === mockDeleteField }
jest.mock('~helpers/firebase', () => ({
  firebaseDb: {},
  doc: jest.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
  setDoc: jest.fn(async () => undefined),
  deleteDoc: jest.fn(async () => undefined),
  deleteField: () => mockDeleteField,
}))
jest.mock('~helpers/firestoreSubcollections', () => ({
  SUBCOLLECTION_NAMES: jest.requireActual('../../helpers/firestoreSubcollectionNames')
    .SUBCOLLECTION_NAMES,
  batchWriteSubcollection: jest.fn(async () => undefined),
}))
jest.mock('~helpers/firestoreMigration', () => ({
  migrateImportedDataToSubcollections: jest.fn(async () => undefined),
}))
let mockSignedInUserId: string | undefined
jest.mock('~helpers/firebaseAuthRuntime', () => ({
  getCurrentAuthUser: () => (mockSignedInUserId ? { uid: mockSignedInUserId } : null),
}))
const mockStorage = new Map<string, string>()
jest.mock('~helpers/storage', () => ({
  storage: {
    getString: (key: string) => mockStorage.get(key),
    set: (key: string, value: string) => mockStorage.set(key, value),
    remove: (key: string) => mockStorage.delete(key),
  },
}))
jest.mock('~helpers/TokenManager', () => ({
  tokenManager: { tryRefresh: jest.fn(async () => false) },
}))
jest.mock('~helpers/toast', () => ({ toast: { error: jest.fn(), success: jest.fn() } }))
jest.mock('~helpers/agentObservability', () => ({
  appLogger: { captureError: jest.fn(), info: jest.fn(), warn: jest.fn() },
}))
jest.mock('~helpers/AutoBackupManager', () => ({
  autoBackupManager: { scheduleBackup: jest.fn(), createBackupNow: jest.fn(async () => true) },
}))
jest.mock('../../migrations/accountMigrationMutationJournal', () => ({
  recordAccountMigrationDeletedDocuments: jest.fn(),
  recordAccountMigrationPreferredDocuments: jest.fn(),
}))

type TestState = {
  user: { id: string; bible: object }
  activity: ReturnType<typeof activityReducer>
}

describe('firestoreMiddleware reading journal (ADR-0128)', () => {
  let state: TestState
  const store = { getState: () => state, dispatch: jest.fn() }
  const next = (action: Action) => {
    state = { ...state, activity: activityReducer(state.activity, action) }
    return action
  }
  const run = (action: Action) => firestoreMiddleware(store as never)(next as never)(action)

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
    mockStorage.clear()
    mockSignedInUserId = 'user-1'
    setAccountMigrationWriteScope('user-1')
    state = {
      user: { id: 'user-1', bible: {} },
      activity: activityReducer(undefined, { type: 'init' }),
    }
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('merges the new flags into the document of their year', async () => {
    await run(recordActivity({ date: '2026-12-12', kind: 'read', chapter: '43-3' }))

    expect(setDoc).toHaveBeenCalledWith(
      { path: 'users/user-1/activity/2026' },
      { days: { '2026-12-12': { read: true } }, chapters: { '43-3': { '2026-12-12': true } } },
      { merge: true }
    )
  })

  it('writes nothing for an entry the journal already holds', async () => {
    await run(recordActivity({ date: '2026-12-12', kind: 'read', chapter: '43-3' }))
    await run(recordActivity({ date: '2026-12-12', kind: 'read', chapter: '43-3' }))
    await run(recordActivity({ date: '2026-12-12', kind: 'read', chapter: '43-4' }))

    expect((setDoc as jest.Mock).mock.calls.map(([, data]) => data)).toEqual([
      { days: { '2026-12-12': { read: true } }, chapters: { '43-3': { '2026-12-12': true } } },
      { chapters: { '43-4': { '2026-12-12': true } } },
    ])
  })

  it('queues the write while the account is not signed in', async () => {
    mockSignedInUserId = undefined
    await run(recordActivity({ date: '2026-12-12', kind: 'meditation' }))

    expect(setDoc).not.toHaveBeenCalled()
    expect(JSON.parse(mockStorage.get('firestore_sync_outbox_v1')!)).toEqual([
      expect.objectContaining({
        userId: 'user-1',
        intent: {
          kind: 'document-set',
          path: ['users', 'user-1', 'activity', '2026'],
          data: { days: { '2026-12-12': { meditation: true } } },
          merge: true,
        },
      }),
    ])
  })

  it('merges the chapters read elsewhere into the document of each year', async () => {
    const at = '2027-01-01T10:00:00.000Z'
    const changes = [
      { year: '2026', chapter: '43-3', when: '2026-12-31', read: true },
      { year: '2027', chapter: '43-4', when: 'before', read: true },
    ]
    await run(recordElsewhere({ changes, at }))
    await run(recordElsewhere({ changes, at }))

    expect((setDoc as jest.Mock).mock.calls).toEqual([
      [
        { path: 'users/user-1/activity/2026' },
        { elsewhere: { '43-3': { '2026-12-31': { read: true, at } } } },
        { merge: true },
      ],
      [
        { path: 'users/user-1/activity/2027' },
        { elsewhere: { '43-4': { before: { read: true, at } } } },
        { merge: true },
      ],
    ])
  })
})
