import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createStore, Provider } from 'jotai'
import { getCommentaryByPublicationId } from '@bible-strong/resource-catalog/commentaries'

const mockPush = jest.fn()
const mockLoad = jest.fn()
const mockOffered = jest.fn()
const mockOffline = jest.fn()
let mockLanguage = 'fr'
let mockPremium = true
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('~i18n', () => ({ getLanguage: () => mockLanguage }))
jest.mock('~helpers/atomWithAsyncStorage', () => ({
  __esModule: true,
  default: (_: string, initial: unknown) => jest.requireActual('jotai').atom(initial),
}))
jest.mock('~features/premium/heldPremium', () => ({
  heldPremiumAtom: jest.requireActual('jotai').atom(null),
  isPremiumHere: () => mockPremium,
}))
jest.mock('~features/premium/premiumStatus', () => ({
  premiumStatusAtom: jest.requireActual('jotai').atom({ kind: 'unknown' }),
}))
jest.mock('~features/premium/premiumVisibility', () => ({
  usePremiumOffered: () => mockOffered(),
}))
jest.mock('~helpers/useLogin', () => ({
  __esModule: true,
  default: () => ({ isLogged: false, user: {} }),
}))
jest.mock('~helpers/analytics', () => ({ trackAnalyticsEvent: jest.fn() }))
jest.mock('~helpers/useConnection', () => ({ isLikelyOfflineAfterFailure: () => mockOffline() }))
jest.mock('../translationService', () => {
  class TranslationError extends Error {
    status: number
    constructor(...args: [number]) {
      super('COMMENTARY_TRANSLATION')
      this.status = args[0]
    }
  }
  return {
    TranslationError,
    loadTranslation: (...args: unknown[]) => mockLoad(...args),
    translationUrl: ({ target, sectionId }: { target: string; sectionId: string }) =>
      `${target}/${sectionId}`,
  }
})

import { TranslationError } from '../translationService'
import { useCommentaryTranslation, type CommentaryTranslation } from '../useCommentaryTranslation'

let now: CommentaryTranslation | undefined
let renderer: ReactTestRenderer | undefined
let client: QueryClient
let store: ReturnType<typeof createStore>

const Reader = ({ work, verses }: { work: string; verses: string }) => {
  // eslint-disable-next-line react-hooks/globals
  now = useCommentaryTranslation({
    entry: getCommentaryByPublicationId(work, 'en'),
    language: 'en',
    book: 43,
    chapter: 3,
    section: { id: `${work}-en-43-3-${verses}`, content: 'original' },
  })
  return null
}
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 10)))
const read = async (work = 'mhcc', verses = '1-8') => {
  const page = (
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <Reader work={work} verses={verses} />
      </QueryClientProvider>
    </Provider>
  )
  act(() => {
    if (renderer) renderer.update(page)
    else renderer = create(page)
  })
  await settle()
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  jest.clearAllMocks()
  mockLanguage = 'fr'
  mockPremium = true
  mockOffered.mockReturnValue(true)
  mockOffline.mockResolvedValue(false)
  mockLoad.mockImplementation(async (url: string) => ({ content: `traduit ${url}` }))
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
  store = createStore()
})
afterEach(() => {
  act(() => renderer?.unmount())
  renderer = undefined
  client.clear()
})

it('leads to the offer without Premium, and asks the service for nothing', async () => {
  mockPremium = false
  await read()
  expect(now).toMatchObject({ state: 'locked', content: 'original' })
  act(() => now!.translate())
  await settle()
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/premium',
    params: { from: 'commentary', door: 'commentary_translation' },
  })
  expect(now!.state).toBe('locked')
  expect(mockLoad).not.toHaveBeenCalled()
})

it('shows the original again once Premium has ended, even for what was translated', async () => {
  await read()
  act(() => now!.translate())
  await settle()
  expect(now!.state).toBe('translated')
  mockPremium = false
  await read('mhcc', '1-8')
  act(() => renderer!.update(<></>))
  await read('mhcc', '1-8')
  expect(now).toMatchObject({ state: 'locked', content: 'original' })
})

it('translates when asked, then the sections that follow, until the original is wanted', async () => {
  await read()
  expect(now!.state).toBe('original')
  expect(mockLoad).not.toHaveBeenCalled()

  act(() => now!.translate())
  await settle()
  expect(now).toMatchObject({ state: 'translated', content: 'traduit fr/mhcc-en-43-3-1-8' })

  await read('mhcc', '9-21')
  expect(now).toMatchObject({ state: 'translated', content: 'traduit fr/mhcc-en-43-3-9-21' })

  act(() => now!.showOriginal())
  await settle()
  expect(now).toMatchObject({ state: 'original', content: 'original' })
  act(() => now!.translate())
  await settle()
  expect(now!.state).toBe('translated')
  expect(mockLoad).toHaveBeenCalledTimes(2)
})

it.each([
  ['limit', () => new TranslationError(503), false],
  ['other', () => new TranslationError(502), false],
  ['offline', () => new TypeError('Network request failed'), true],
] as const)('says what went wrong (%s), keeps the original, and tries again', async (...given) => {
  const [trouble, failure, offline] = given
  mockOffline.mockResolvedValue(offline)
  mockLoad.mockRejectedValueOnce(failure())
  await read()
  act(() => now!.translate())
  await settle()
  expect(now).toMatchObject({ state: 'failed', trouble, content: 'original' })
  act(() => now!.translate())
  await settle()
  expect(now!.state).toBe('translated')
})

it('offers nothing in the language of the work, for reserved rights, or where Premium is not sold', async () => {
  mockLanguage = 'en'
  await read()
  expect(now).toBeUndefined()

  mockLanguage = 'fr'
  await read('sdabc')
  expect(now).toBeUndefined()

  mockPremium = false
  mockOffered.mockReturnValue(false)
  await read()
  expect(now).toBeUndefined()
})
