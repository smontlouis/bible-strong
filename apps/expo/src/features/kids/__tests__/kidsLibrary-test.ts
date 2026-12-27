const mockKept = new Map<string, string>()
jest.mock('../kidsConfig', () => ({ kidsMedia: (key: string) => key, slicePicture: String }))
jest.mock('../kidsPathLayout', () => ({ SLICE_COUNT: 1 }))
jest.mock('../kidsFiles', () => ({ openKidsFiles: async () => {}, prefetchKids: () => {} }))
jest.mock('../kidsStorage', () => ({
  readKept: async (key: string) => mockKept.get(key),
  writeKept: async (key: string, text: string) => void mockKept.set(key, text),
  keepOnly: async (key: string) => {
    const folder = key.slice(0, key.lastIndexOf('/') + 1)
    for (const other of mockKept.keys())
      if (other.startsWith(folder) && other !== key) mockKept.delete(other)
  },
}))

type Module = typeof import('../kidsLibrary')

const file = (content: object) =>
  JSON.stringify({ format: 'bible-strong-kids', version: 1, ...content })
const pointerTo = (hash: string) => {
  const document = { hash, bytes: 1 }
  return file({ index: document, texts: { fr: { titles: document, stories: document } } })
}

let online = true
let current = 'old'
const fetched = (key: string) =>
  key === 'catalog.json' ? pointerTo(current) : file({ from: key, files: {} })

/** The app opens: its modules start again, what it kept stays. */
const launch = (): Module => {
  jest.resetModules()
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- a new launch
  return require('../kidsLibrary')
}
const refreshed = () => jest.advanceTimersByTimeAsync(4_000)

beforeEach(() => {
  jest.useFakeTimers()
  mockKept.clear()
  online = true
  current = 'old'
  globalThis.fetch = jest.fn(async (key: string) => {
    if (!online) throw new Error('offline')
    return { ok: true, text: async () => fetched(key) }
  }) as unknown as typeof fetch
})
afterEach(() => jest.useRealTimers())

describe('the texts kept on the device', () => {
  it('reads its own files until the app closes, though newer ones came', async () => {
    const first = launch()
    await first.loadKidsCatalog('fr')
    await first.loadKidsWords('fr')

    current = 'new'
    const second = launch()
    await second.loadKidsCatalog('fr')
    await refreshed()
    expect(mockKept.has('stories/fr/new.json')).toBe(true)
    online = false
    await expect(second.loadKidsWords('fr')).resolves.toMatchObject({ from: 'stories/fr/old.json' })
  })

  it('opens on the newer files the next time, and then lets the older ones go', async () => {
    await launch().loadKidsCatalog('fr')
    current = 'new'
    await launch().loadKidsCatalog('fr')
    await refreshed()

    online = false
    const third = launch()
    await third.loadKidsCatalog('fr')
    await expect(third.loadKidsWords('fr')).resolves.toMatchObject({ from: 'stories/fr/new.json' })
    await refreshed()
    expect([...mockKept.keys()].filter(key => key.includes('old'))).toEqual([])
  })
})
