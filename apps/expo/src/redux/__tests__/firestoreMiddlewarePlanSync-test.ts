import type { Action } from '@reduxjs/toolkit'
import { setDoc } from '~helpers/firebase'
import { setAccountMigrationWriteScope } from '~state/migration'
import firestoreMiddleware from '../firestoreMiddleware'
import planReducer, {
  addPlan,
  markEntitySliceAsRead,
  markEntitySliceAsUnread,
  startPlan,
} from '../modules/plan'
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

const plan = {
  id: 'plan-1',
  kind: 'reading-plan',
  type: 'reading-plan',
  title: 'Lire les écritures',
  lang: 'fr',
  author: {},
  sections: [
    {
      id: 'section-1',
      title: '',
      subTitle: '',
      readingSlices: ['day-1', 'day-2'].map(id => ({
        id,
        slices: [
          { type: 'Chapter', id: `${id}-a`, chapters: '1|1-3' },
          { type: 'Text', id: `${id}-b`, description: 'Méditation' },
        ],
      })),
    },
  ],
} as never

type TestState = { user: { id: string }; plan: ReturnType<typeof planReducer> }

describe('firestoreMiddleware reading-plan progress (#589)', () => {
  let state: TestState
  const store = { getState: () => state, dispatch: jest.fn() }
  const next = (action: Action) => {
    state = { ...state, plan: planReducer(state.plan, action) }
    return action
  }
  const run = (action: Action) => firestoreMiddleware(store as never)(next as never)(action)
  const element = (entitySliceId: string) => ({
    planId: 'plan-1',
    readingSliceId: 'day-1',
    entitySliceId,
  })
  const lastPlanWrite = () =>
    (setDoc as jest.Mock).mock.calls.filter(([, data]) => 'plan' in data).at(-1)?.[1].plan

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
    mockStorage.clear()
    mockSignedInUserId = 'user-1'
    setAccountMigrationWriteScope('user-1')
    const planState = planReducer(
      planReducer(undefined, addPlan(plan)),
      startPlan({ planId: 'plan-1', startDate: '2026-12-01' })
    )
    state = { user: { id: 'user-1' }, plan: planState }
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('saves an element marked as read to the account', async () => {
    await run(markEntitySliceAsRead(element('day-1-a')))

    expect(lastPlanWrite()).toEqual([
      expect.objectContaining({ id: 'plan-1', entitySlices: { 'day-1': ['day-1-a'] } }),
    ])
  })

  it('saves a day completed through its last element to the account', async () => {
    await run(markEntitySliceAsRead(element('day-1-a')))
    await run(markEntitySliceAsRead(element('day-1-b')))

    expect(lastPlanWrite()).toEqual([
      expect.objectContaining({
        id: 'plan-1',
        readingSlices: { 'day-1': 'Completed', 'day-2': 'Next' },
      }),
    ])
  })

  it('saves an element marked as unread to the account', async () => {
    await run(markEntitySliceAsRead(element('day-1-a')))
    await run(markEntitySliceAsUnread(element('day-1-a')))

    expect(lastPlanWrite()).toEqual([
      expect.not.objectContaining({ entitySlices: { 'day-1': ['day-1-a'] } }),
    ])
    expect((setDoc as jest.Mock).mock.calls).toHaveLength(2)
  })
})
