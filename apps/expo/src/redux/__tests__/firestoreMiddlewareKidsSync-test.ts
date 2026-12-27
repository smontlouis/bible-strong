import type { Action } from '@reduxjs/toolkit'
import { setDoc } from '~helpers/firebase'
import { setAccountMigrationWriteScope } from '~state/migration'
import firestoreMiddleware from '../firestoreMiddleware'
import kidsReducer, { readKidsStory } from '../modules/kids'
import { receiveLiveUpdates, USER_LOGOUT } from '../modules/user'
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
  kids: ReturnType<typeof kidsReducer>
}

const accountWith = (kidsStories?: Record<string, number>, id = 'user-1') =>
  receiveLiveUpdates({ remoteUserData: { id, kidsStories } } as unknown as Parameters<
    typeof receiveLiveUpdates
  >[0])

describe("firestoreMiddleware children's stories", () => {
  let state: TestState
  const store = { getState: () => state, dispatch: jest.fn() }
  const next = (action: Action) => {
    state = { ...state, kids: kidsReducer(state.kids, action) }
    return action
  }
  const run = (action: Action) => firestoreMiddleware(store as never)(next as never)(action)
  const written = () => (setDoc as jest.Mock).mock.calls.map(([, data]) => data)

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
    mockStorage.clear()
    mockSignedInUserId = 'user-1'
    setAccountMigrationWriteScope('user-1')
    state = {
      user: { id: 'user-1', bible: {} },
      kids: kidsReducer(undefined, { type: 'init' }),
    }
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('writes a story the first time it is read, and only that one', async () => {
    await run(readKidsStory({ id: 'noel-1', readAt: 10 }))
    await run(readKidsStory({ id: 'noel-1', readAt: 20 }))
    await run(readKidsStory({ id: 'noel-2', readAt: 30 }))
    expect((setDoc as jest.Mock).mock.calls).toEqual([
      [{ path: 'users/user-1' }, { kidsStories: { 'noel-1': 10 } }, { merge: true }],
      [{ path: 'users/user-1' }, { kidsStories: { 'noel-2': 30 } }, { merge: true }],
    ])
  })

  it('queues the write while the account is not signed in', async () => {
    mockSignedInUserId = undefined
    await run(readKidsStory({ id: 'noel-1', readAt: 10 }))
    expect(setDoc).not.toHaveBeenCalled()
    expect(JSON.parse(mockStorage.get('firestore_sync_outbox_v1')!)).toEqual([
      expect.objectContaining({
        userId: 'user-1',
        intent: expect.objectContaining({ data: { kidsStories: { 'noel-1': 10 } } }),
      }),
    ])
  })

  it("adds another device's stories, and gives the account those read before signing in", async () => {
    state.user.id = ''
    await run(readKidsStory({ id: 'noel-1', readAt: 10 }))
    await run(readKidsStory({ id: 'ruth-1', readAt: 20 }))
    expect(setDoc).not.toHaveBeenCalled()

    state.user.id = 'user-1'
    await run(accountWith({ 'noel-1': 5, 'david-1': 6 }))
    expect(state.kids.read).toEqual({ 'noel-1': 5, 'ruth-1': 20, 'david-1': 6 })
    expect(written()).toEqual([{ kidsStories: { 'ruth-1': 20 } }])

    // Once the account knows them all, its document writes nothing back.
    await run(accountWith(state.kids.read))
    expect(written()).toHaveLength(1)
  })

  it('leaves nothing to the next account of the device', async () => {
    await run(readKidsStory({ id: 'noel-1', readAt: 10 }))
    next({ type: USER_LOGOUT })
    expect(state.kids.read).toEqual({})
    state.user.id = 'user-2'
    mockSignedInUserId = 'user-2'
    setAccountMigrationWriteScope('user-2')
    await run(accountWith(undefined, 'user-2'))
    expect(written()).toHaveLength(1)
  })

  it('reads only well-formed entries of the account', async () => {
    await run(accountWith({ 'noel-1': 'no', 'noel-2': 3 } as never))
    expect(state.kids.read).toEqual({ 'noel-2': 3 })
  })
})
