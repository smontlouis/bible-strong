const mockIdToken = jest.fn()
const mockUser = jest.fn()
jest.mock('~helpers/firebaseAuthRuntime', () => ({ getRestoredAuthUser: () => mockUser() }))

import { loadTranslation, translationUrl } from '../translationService'

const URL = 'https://translations.bible-strong.app/v1/fr/mhcc/en/43/3/1-8'
const answers = (...list: { status: number; body?: unknown }[]) => {
  const fetched = jest.fn()
  for (const { status, body } of list)
    fetched.mockResolvedValueOnce({
      status,
      ok: status === 200,
      json: async () => body,
    })
  globalThis.fetch = fetched as unknown as typeof fetch
  return fetched
}
const load = (onProgress = jest.fn(), signal = new AbortController().signal) =>
  loadTranslation(URL, signal, onProgress)

const realFetch = globalThis.fetch
beforeEach(() => {
  jest.clearAllMocks()
  mockIdToken.mockResolvedValue('account')
  mockUser.mockResolvedValue({ getIdToken: mockIdToken })
})
afterEach(() => {
  jest.useRealTimers()
  globalThis.fetch = realFetch
})

it('names a section by its place and the end of its identity', () => {
  const place = { target: 'fr', commentary: 'mhcc', source: 'en', book: 43, chapter: 3 }
  expect(translationUrl({ ...place, sectionId: 'mhcc-en-43-3-1-8' })).toBe(URL)
  expect(translationUrl({ ...place, sectionId: 'mhcc-en-43-4-1-8' })).toBeUndefined()
})

it('proves the account at every request', async () => {
  const fetched = answers({ status: 200, body: { content: '<p>Bonjour</p>' } })
  expect(await load()).toEqual({ content: '<p>Bonjour</p>' })
  expect(fetched).toHaveBeenCalledWith(
    URL,
    expect.objectContaining({
      headers: { Authorization: 'Bearer account' },
    })
  )
})

it('waits for the account a page gets back after it loads', async () => {
  let restore: (user: unknown) => void = () => undefined
  mockUser.mockReturnValue(new Promise(resolve => (restore = resolve)))
  const fetched = answers({ status: 200, body: { content: 'ok' } })
  const loaded = load()
  await Promise.resolve()
  expect(fetched).not.toHaveBeenCalled()
  restore({ getIdToken: mockIdToken })
  expect(await loaded).toEqual({ content: 'ok' })
  expect(fetched).toHaveBeenCalledTimes(1)
})

it('tells how far a long section is, and asks again until it is there', async () => {
  const fetched = answers(
    { status: 202, body: { done: 2, total: 5 } },
    { status: 202, body: { done: 4, total: 5 } },
    { status: 200, body: { content: 'fin' } }
  )
  const onProgress = jest.fn()
  expect(await load(onProgress)).toEqual({ content: 'fin' })
  expect(onProgress.mock.calls).toEqual([[{ done: 2, total: 5 }], [{ done: 4, total: 5 }]])
  expect(fetched).toHaveBeenCalledTimes(3)
})

it('renews its proof once', async () => {
  answers({ status: 401 }, { status: 200, body: { content: 'ok' } })
  expect(await load()).toEqual({ content: 'ok' })
  expect(mockIdToken.mock.calls).toEqual([[false], [true]])

  const fetched = answers({ status: 401 }, { status: 401 })
  await expect(load()).rejects.toMatchObject({ status: 401 })
  expect(fetched).toHaveBeenCalledTimes(2)
})

it('waits a little when too much is asked for at once', async () => {
  jest.useFakeTimers()
  const fetched = answers({ status: 429 }, { status: 200, body: { content: 'ok' } })
  const loaded = load()
  await jest.advanceTimersByTimeAsync(5_000)
  expect(fetched).toHaveBeenCalledTimes(1)
  await jest.advanceTimersByTimeAsync(2_000)
  expect(await loaded).toEqual({ content: 'ok' })
})

it.each([403, 404, 502, 503])('gives up at once on a %i', async status => {
  const fetched = answers({ status })
  await expect(load()).rejects.toMatchObject({ status })
  expect(fetched).toHaveBeenCalledTimes(1)
})
