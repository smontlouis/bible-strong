import type { Action } from '@reduxjs/toolkit'
import { setDoc } from '~helpers/firebase'
import { setAccountMigrationWriteScope } from '~state/migration'
import firestoreMiddleware from '../firestoreMiddleware'
import planReducer, {
  addCustomPlan,
  addPlan,
  fetchPlan,
  resetPlan,
  markEntitySliceAsRead,
  markEntitySliceAsUnread,
  startPlan,
  updatePlans,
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

describe('plans the reader builds', () => {
  const recipe = {
    generator: 1,
    title: 'Les Évangiles en 30 jours',
    lang: 'fr' as const,
    books: [40, 41, 42, 43],
    order: 'canonical' as const,
    split: 'length' as const,
    days: 30,
  }
  const built = { ...(plan as object), id: 'custom-abc', custom: recipe } as never
  let state: TestState
  const store = { getState: () => state, dispatch: jest.fn() }
  const next = (action: Action) => {
    state = { ...state, plan: planReducer(state.plan, action) }
    return action
  }
  const run = (action: Action) => firestoreMiddleware(store as never)(next as never)(action)
  const lastPlanWrite = () =>
    (setDoc as jest.Mock).mock.calls.filter(([, data]) => 'plan' in data).at(-1)?.[1].plan

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
    mockSignedInUserId = 'user-1'
    setAccountMigrationWriteScope('user-1')
    state = { user: { id: 'user-1' }, plan: planReducer(undefined, { type: 'init' }) }
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('saves the recipe and the reading days with the progress', async () => {
    await run(
      addCustomPlan({ plan: built, startDate: '2026-12-07', readingWeekdays: [1, 2, 3, 4, 5] })
    )

    expect(state.plan.myPlans.map(item => item.id)).toEqual(['custom-abc'])
    expect(lastPlanWrite()).toEqual([
      {
        id: 'custom-abc',
        status: 'Progress',
        readingSlices: {},
        startDate: '2026-12-07',
        readingWeekdays: [1, 2, 3, 4, 5],
        custom: recipe,
      },
    ])
  })

  it('keeps the recipe and the calendar when the plan starts over', () => {
    const started = planReducer(
      undefined,
      addCustomPlan({ plan: built, startDate: '2026-12-07', readingWeekdays: [0, 6] })
    )
    started.ongoingPlans[0].readingSlices = { d1: 'Completed' }
    const reset = planReducer(started, resetPlan('custom-abc'))

    expect(reset.ongoingPlans).toEqual([
      {
        id: 'custom-abc',
        status: 'Progress',
        readingSlices: {},
        startDate: '2026-12-07',
        readingWeekdays: [0, 6],
        custom: recipe,
      },
    ])
  })

  it('rebuilds a plan from its synced recipe on another device', async () => {
    const synced = planReducer(undefined, addCustomPlan({ plan: built, startDate: '2026-12-07' }))
    const device = { ...synced, myPlans: [] }
    const action = await fetchPlan({ id: 'custom-abc' })(
      jest.fn(),
      () => ({ plan: device }) as never,
      undefined
    )

    expect(action.type).toBe(fetchPlan.fulfilled.type)
    const rebuilt = action.payload as { custom: unknown; sections: { readingSlices: unknown[] }[] }
    expect(rebuilt.custom).toEqual(recipe)
    expect(rebuilt.sections[0].readingSlices).toHaveLength(30)
  })

  it('builds again, once updated, the plan an older app built without its passages', async () => {
    const composed = { ...recipe, generator: 2, passages: '19.2;43.3:1-21', ownDays: true, days: 2 }
    // The older app kept the recipe, but read the whole books it names.
    const wrong = { ...(built as object), custom: composed } as never
    let device = planReducer(undefined, addCustomPlan({ plan: wrong, startDate: '2026-12-07' }))
    const old = { ...(built as object), id: 'custom-old' } as never
    device = planReducer(device, addCustomPlan({ plan: old, startDate: '2026-12-07' }))
    const launches: string[] = []
    const getState = () => ({ plan: device }) as never
    const dispatch = (action: unknown): unknown => {
      if (typeof action === 'function') return action(dispatch, getState, undefined)
      const { type, payload } = action as { type: string; payload: { id: string } }
      if (type === fetchPlan.fulfilled.type) launches.push(payload.id)
      device = planReducer(device, action as Action)
      return action
    }

    await dispatch(updatePlans())
    expect(launches).toEqual(['custom-abc'])
    const [slices] = device.myPlans
      .filter(item => item.id === 'custom-abc')
      .map(item => item.sections[0].readingSlices.flatMap(day => day.slices))
    expect(slices).toMatchObject([{ chapters: '19|2' }, { verses: '43|3:1-21' }])

    // Built by this app: the next launch leaves it as it is.
    await dispatch(updatePlans())
    expect(launches).toEqual(['custom-abc'])
  })
})
