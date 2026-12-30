import { voicePack, voicePacksOf, type KidsFiles } from '../kidsFormat'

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
  trimHeard: async () => {},
  soundBytes: async () => 0,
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

const sound = (hash = HASH) => ({ file: [hash, 5] as [string, number], seconds: 1, db: 0 })
const told = (hash = HASH) => ({
  file: [hash, 100] as [string, number],
  seconds: 60,
  marks: {},
  pages: [],
})
const scoreOf = (...names: string[]) => ({
  lead: 0,
  tail: 0,
  music: names.map(name => ({ sound: name, from: 'start', to: 'end' })),
  places: [],
  noises: [{ at: 'start', wait: 1 }],
})
const scores = {
  sounds: { sea: sound(), wind: sound(), bell: sound() },
  scores: {
    'noel-1': scoreOf('bell'),
    'noel-2': scoreOf('bell', 'wind'),
    'ruth-1': scoreOf('wind', 'sea'),
    'ruth-2': scoreOf('sea'),
  },
}
const voices = {
  stories: {
    'noel-1': told(),
    'noel-2': told(),
    'ruth-1': told(),
    'ruth-2': { planned: [] },
  },
}
const french = voicePacksOf('fr', voices, scores)

describe('the voices kept on the device', () => {
  it('come with their series, or that of its first story alone', async () => {
    await store.openKidsFiles(files)
    await store.openKidsSounds(french)
    expect(french.packs[voicePack('fr', 'noel')].bytes).toBe(210)
    await store.keepSeries('noel', voicePack('fr', 'noel-1'))
    expect(kept()).toEqual(['l/fr/noel-1', 'p/noel-1-1', 'p/noel-1-2', 's/bell', 't/noel-1'])
    await store.keepSeries('noel', voicePack('fr', 'noel'))
    expect(kept()).toContain('l/fr/noel-2')
    expect(store.soundSource('l/fr/noel-2', told(), { streamed: true })).toMatch(/^file:/)
  })

  it('never come with the pictures of all the series', async () => {
    await store.openKidsFiles(files)
    await store.openKidsSounds(french)
    await store.keepAllSeries()
    expect(kept().filter(name => /^[ls]/.test(name))).toEqual([])
  })

  it('leave with their series, but for the sounds another one needs', async () => {
    mockDisk.add(`files/l/es/noel-2-1.${HASH}.mp3`)
    await store.openKidsFiles(files)
    await store.openKidsSounds(french)
    await store.keepSeries('noel', voicePack('fr', 'noel'))
    await store.keepSeries('ruth', voicePack('fr', 'ruth'))
    await store.removeSeries('noel')
    await store.syncKidsFiles()
    expect(kept()).toEqual(['l/fr/ruth-1', 'p/ruth-1-1', 's/sea', 's/wind', 't/noel-1'])
  })

  it('stop alone, and leave the pictures', async () => {
    await store.openKidsFiles(files)
    await store.openKidsSounds(french)
    await store.keepSeries('noel', voicePack('fr', 'noel'))
    await store.removeVoices('noel')
    await store.syncKidsFiles()
    expect(kept()).toEqual(['p/noel-1-1', 'p/noel-1-2', 't/noel-1'])
  })

  it('go on at the next launch, once their index is read', async () => {
    await store.openKidsFiles(files)
    await store.openKidsSounds(french)
    mockNetwork = false
    await store.keepSeries('ruth', voicePack('fr', 'ruth'))
    mockNetwork = true
    await store.openKidsSounds(french)
    await store.syncKidsFiles()
    expect(kept()).toContain('l/fr/ruth-1')
  })

  it('give way to a voice read again', async () => {
    mockDisk.add(`files/l/fr/noel-1.${HASH}.mp3`)
    await store.openKidsFiles(files)
    const again = { stories: { 'noel-1': told('cccccccccccc') } }
    await store.openKidsSounds(voicePacksOf('fr', again, scores))
    expect(kept()).toEqual([])
    expect(store.soundSource('l/fr/noel-1', told('cccccccccccc'), { streamed: true })).toMatch(
      /^https:/
    )
  })
})

describe('a sound heard', () => {
  it('is brought once, kept, and heard without a network the next time', async () => {
    await store.openKidsFiles(files)
    const file = sound()
    const [one, two] = [store.soundSource('s/sea', file), store.soundSource('s/sea', file)]
    await expect(Promise.all([one, two])).resolves.toEqual([
      `file:///kids/files/s/sea.${HASH}.mp3`,
      `file:///kids/files/s/sea.${HASH}.mp3`,
    ])
    mockNetwork = false
    expect(store.soundSource('s/sea', file)).toMatch(/^file:/)
  })

  it('is asked of the media host when it cannot be kept', async () => {
    mockNetwork = false
    await expect(store.soundSource('s/sea', sound())).resolves.toMatch(/^https:/)
  })

  it('is brought again when its copy would not play', async () => {
    await store.openKidsFiles(files)
    await store.soundSource('s/sea', sound())
    expect(store.soundSource('s/sea', sound(), { again: true })).toBeInstanceOf(Promise)
    expect(kept()).toEqual([])
  })

  it('keeps its copy when it was the media host that failed', async () => {
    await store.openKidsFiles(files)
    await store.openKidsSounds(french)
    expect(store.soundSource('l/fr/noel-1', told(), { streamed: true })).toMatch(/^https:/)
    await store.keepSeries('noel', voicePack('fr', 'noel-1'))
    store.soundSource('l/fr/noel-1', told(), { streamed: true, again: true })
    expect(kept()).toContain('l/fr/noel-1')
  })

  it('is light on a slow network, and whichever is here without one', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- the one of this launch
    const speed: typeof import('../listen/speed') = require('../listen/speed')
    const both = { ...sound(), light: ['bbbbbbbbbbbb', 40] as [string, number] }
    await store.openKidsFiles(files)
    speed.madeWait()
    await store.soundSource('s/sea', both)
    expect([...mockDisk]).toEqual(['files/s/low/sea.bbbbbbbbbbbb.mp3'])
    jest.spyOn(speed, 'isSlow').mockReturnValue(false)
    jest.spyOn(speed, 'isOffline').mockReturnValue(true)
    expect(store.soundSource('s/sea', both)).toMatch(/^file:.*low\/sea/)
  })

  it('goes with its series in its light version too', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- the one of this launch
    const speed: typeof import('../listen/speed') = require('../listen/speed')
    await store.openKidsFiles(files)
    await store.openKidsSounds(
      voicePacksOf(
        'fr',
        { stories: { 'noel-1': { ...told(), light: ['bbbbbbbbbbbb', 40] } } },
        {
          ...scores,
          sounds: { ...scores.sounds, bell: { ...sound(), light: ['bbbbbbbbbbbb', 40] } },
        }
      )
    )
    speed.madeWait()
    await store.soundSource('s/bell', { ...sound(), light: ['bbbbbbbbbbbb', 40] })
    expect(kept()).toEqual(['s/low/bell'])
    await store.removeSeries('noel')
    expect(kept()).toEqual([])
  })
})
