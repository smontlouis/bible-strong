import { loadPageVoice } from '../pageVoice'

const mockKept = new Map<string, string>()
jest.mock('../../kidsStorage', () => ({
  readKept: async (key: string) => mockKept.get(key),
  writeKept: async (key: string, text: string) => void mockKept.set(key, text),
}))
const mockToken = jest.fn(async (renewed: boolean) => (renewed ? 'new' : 'old'))
jest.mock('~helpers/resourceAppCheck', () => ({
  getResourceAppCheckToken: (renewed: boolean) => mockToken(renewed),
}))
jest.mock('~helpers/firebaseAuthRuntime', () => ({ getCurrentAuthUser: () => null }))

type Answer = number | 'lost'
/** What the service answers, one after the other. */
const answers = (...list: Answer[]) => {
  const fetched = jest.fn(async (_url: string, _init?: RequestInit) => {
    const next = list.shift() ?? 200
    if (next === 'lost') throw new TypeError('Network request failed')
    return { ok: next === 200, status: next, text: async () => '{"seconds":9}' }
  })
  globalThis.fetch = fetched as unknown as typeof fetch
  return fetched
}
const load = async () => {
  const loading = loadPageVoice('es', 'elie-1', 0).catch(error => error)
  await jest.advanceTimersByTimeAsync(10_000)
  return loading
}

beforeEach(() => {
  jest.useFakeTimers()
  mockKept.clear()
  mockToken.mockClear()
})
afterEach(() => jest.useRealTimers())

describe('the voice of a page', () => {
  it('needs no proof once it is made', async () => {
    answers(200)
    await expect(load()).resolves.toEqual({ seconds: 9 })
    expect(mockToken).not.toHaveBeenCalled()
  })

  it('is made for the application, whose proof is renewed when it is out of date', async () => {
    const fetched = answers(401, 401, 200)
    await expect(load()).resolves.toEqual({ seconds: 9 })
    expect(mockToken.mock.calls).toEqual([[false], [true]])
    expect(fetched).toHaveBeenCalledTimes(3)
  })

  it('is asked once more after a request lost, or too many', async () => {
    answers('lost', 200)
    await expect(load()).resolves.toEqual({ seconds: 9 })
    answers(429, 200)
    await expect(load()).resolves.toEqual({ seconds: 9 })
  })

  it('is heard again without a network', async () => {
    answers(200)
    await load()
    answers('lost', 'lost')
    await expect(load()).resolves.toEqual({ seconds: 9 })
  })

  it('says what the service said, and does not insist: a page tried again can be paid for', async () => {
    const fetched = answers(503)
    await expect(load()).resolves.toMatchObject({ status: 503 })
    answers(502)
    await expect(load()).resolves.toMatchObject({ status: 502 })
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  it('is not told from its copy to who may no longer hear it', async () => {
    answers(200)
    await load()
    answers(403)
    await expect(load()).resolves.toMatchObject({ status: 403 })
  })
})
