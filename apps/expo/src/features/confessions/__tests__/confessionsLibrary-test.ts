import french from '../content/confessions.fr.json'
import { loadConfessions } from '../confessionsLibrary'
import { keepConfessions, readKeptConfessions } from '../confessionsStore'

jest.mock('../confessionsStore', () => ({
  readKeptConfessions: jest.fn(async () => undefined),
  keepConfessions: jest.fn(async () => undefined),
}))

const HASH = '0123456789ab'
const NEWER = 'ba9876543210'
const text = JSON.stringify(french)
const keep = jest.mocked(keepConfessions)
const readKept = jest.mocked(readKeptConfessions)
const settle = () => new Promise(resolve => setTimeout(resolve, 0))

const serve = (hash: string, file = text) => {
  const served = jest.fn(async (url: string) => ({
    ok: true,
    text: async () =>
      url.endsWith('/catalog.json')
        ? JSON.stringify({
            format: 'bible-strong-confessions-catalog',
            version: 1,
            languages: { fr: { hash, bytes: file.length } },
          })
        : file,
  }))
  globalThis.fetch = served as never
  return served
}

describe('the texts of « Une foi, des traditions »', () => {
  const original = globalThis.fetch
  beforeEach(() => jest.clearAllMocks())
  afterEach(() => {
    globalThis.fetch = original
  })

  it('reads the current file of the language, and keeps it', async () => {
    const served = serve(HASH)
    expect((await loadConfessions('fr')).doctrines).toHaveLength(french.doctrines.length)
    expect(served.mock.calls[1][0]).toBe(
      `https://media.bible-strong.app/confessions/fr/${HASH}.json`
    )
    expect(keep).toHaveBeenCalledWith('fr', { hash: HASH, text })
  })

  it('opens on the copy of the device without a network', async () => {
    readKept.mockResolvedValueOnce({ hash: HASH, text })
    globalThis.fetch = jest.fn(async () => {
      throw new Error('offline')
    }) as never
    expect((await loadConfessions('fr')).language).toBe('fr')
    await settle()
    expect(keep).not.toHaveBeenCalled()
  })

  it('fetches a correction behind the copy, for the next launch', async () => {
    readKept.mockResolvedValueOnce({ hash: HASH, text })
    serve(NEWER)
    await loadConfessions('fr')
    await settle()
    expect(keep).toHaveBeenCalledWith('fr', { hash: NEWER, text })
  })

  it('refuses a file it does not know, and keeps nothing', async () => {
    serve(HASH, '{"version":2}')
    await expect(loadConfessions('fr')).rejects.toThrow('CONFESSIONS_FORMAT')
    expect(keep).not.toHaveBeenCalled()
  })
})
