import type { KidsFiles } from '../kidsFormat'

const mockDisk = new Set<string>()
let mockNetwork = true
/** Holds a download on its way, until the test lets it land. */
let mockHeld: Promise<void> | undefined
jest.mock('../kidsConfig', () => ({
  ...jest.requireActual('../kidsConfig'),
  kidsMedia: (key: string) => `https://media.test/kids/${key}`,
}))
jest.mock('../kidsStorage', () => ({
  keepsFiles: true,
  localUri: (key: string) => `file:///kids/${key}`,
  listKept: async () =>
    [...mockDisk].map(key => {
      const [, name, hash] = /^files\/(.+)\.(\w{12})\.\w+$/.exec(key)!
      return [name, hash]
    }),
  downloadFile: async (key: string) => {
    if (!mockNetwork) throw new Error('offline')
    await mockHeld
    mockDisk.add(key)
  },
  removeFile: async (key: string) => void mockDisk.delete(key),
  removeAllFiles: async () => mockDisk.clear(),
}))
jest.mock('~helpers/analytics', () => ({ trackAnalyticsEvent: jest.fn() }))
jest.mock('~helpers/runtimeConfig', () => ({ isOfflineModeForced: false }))
jest.mock('~helpers/storage', () => {
  const values = new Map<string, string>()
  return {
    storage: {
      getString: (key: string) => values.get(key),
      set: (key: string, value: string) => void values.set(key, value),
      remove: (key: string) => void values.delete(key),
      clearAll: () => values.clear(),
    },
  }
})
jest.mock('expo-image', () => ({ Image: { prefetch: jest.fn() } }))
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: async () => ({ type: 'cellular' }) },
}))

const HASH = 'aaaaaaaaaaaa'
const files: KidsFiles = {
  't/noel-1': [HASH, 10],
  'p/noel-1-1': [HASH, 20],
  'p/noel-1-2': [HASH, 30],
  'p/ruth-1-1': [HASH, 40],
}
type Module = typeof import('../kidsFiles')
let store: Module

beforeEach(async () => {
  mockDisk.clear()
  mockNetwork = true
  mockHeld = undefined
  jest.resetModules()
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- a new launch for each test
  store = require('../kidsFiles')
  await store.removeAllSeries()
})

// Forgets the retry a failed picture has planned.
afterEach(() => {
  store.networkReturned()
  return store.syncKidsFiles()
})

const kept = () => [...mockDisk].map(key => key.split('.')[0].slice(6)).sort()

describe('the pictures kept on the device', () => {
  it('keeps a series with the path and the covers, and nothing unasked on a mobile plan', async () => {
    await store.openKidsFiles(files)
    await store.syncKidsFiles()
    expect(kept()).toEqual([])
    await store.keepSeries('noel')
    expect(kept()).toEqual(['p/noel-1-1', 'p/noel-1-2', 't/noel-1'])
    expect(store.kidsUri('p/noel-1-1')).toBe(`file:///kids/files/p/noel-1-1.${HASH}.avif`)
    expect(store.kidsUri('p/ruth-1-1')).toMatch(/^https:/)
  })

  it('leaves a picture where the reader saw it, unless it failed there', async () => {
    await store.openKidsFiles(files)
    expect(store.kidsUri('p/noel-1-1')).toMatch(/^https:/)
    await store.keepSeries('noel')
    expect(store.kidsUri('p/noel-1-1')).toMatch(/^https:/)
    store.pictureFailed('p/noel-1-1')
    expect(store.kidsUri('p/noel-1-1')).toMatch(/^file:/)
  })

  it('asks again for a picture that failed, though the network never said it was back', async () => {
    jest.useFakeTimers()
    await store.openKidsFiles(files)
    store.pictureFailed('p/noel-1-1')
    store.pictureFailed('p/noel-1-2')
    expect(jest.getTimerCount()).toBe(1)
    jest.advanceTimersByTime(8_000)
    expect(jest.getTimerCount()).toBe(0)
    store.pictureFailed('p/noel-1-1')
    jest.advanceTimersByTime(8_000)
    expect(jest.getTimerCount()).toBe(1)
    store.networkReturned()
    expect(jest.getTimerCount()).toBe(0)
    jest.useRealTimers()
  })

  it('goes on with a download when the network comes back', async () => {
    await store.openKidsFiles(files)
    mockNetwork = false
    await store.keepAllSeries()
    expect(kept()).toEqual([])
    mockNetwork = true
    store.networkReturned()
    await store.syncKidsFiles()
    expect(kept()).toHaveLength(4)
  })

  it('gives back one series, and keeps the others that were asked with it', async () => {
    await store.openKidsFiles(files)
    await store.keepAllSeries()
    await store.removeSeries('noel')
    await store.syncKidsFiles()
    expect(kept()).toEqual(['p/ruth-1-1', 't/noel-1'])
    expect(store.kidsUri('p/noel-1-1')).toMatch(/^https:/)
  })

  it('leaves nothing of a series removed while its pictures come', async () => {
    mockDisk.add(`files/t/noel-1.${HASH}.avif`)
    await store.openKidsFiles(files)
    let land = () => {}
    mockHeld = new Promise(resolve => (land = resolve))
    void store.keepSeries('ruth')
    await new Promise(resolve => setTimeout(resolve, 0))
    const removed = store.removeSeries('ruth')
    land()
    await removed
    await store.syncKidsFiles()
    expect(kept()).not.toContain('p/ruth-1-1')
  })

  it('finds at launch what is here, and drops a picture painted again', async () => {
    mockDisk.add(`files/p/noel-1-1.${HASH}.avif`)
    mockDisk.add('files/p/noel-1-2.bbbbbbbbbbbb.avif')
    await store.openKidsFiles(files)
    expect(kept()).toEqual(['p/noel-1-1'])
    expect(store.kidsUri('p/noel-1-1')).toMatch(/^file:/)
    expect(store.kidsUri('p/noel-1-2')).toMatch(/^https:/)
  })
})
