const mockGetToken = jest.fn()
const mockInitialize = jest.fn()
const mockFetch = jest.fn()

jest.mock('firebase/app-check', () => ({
  getToken: (...args: unknown[]) => mockGetToken(...args),
  initializeAppCheck: (...args: unknown[]) => mockInitialize(...args),
  ReCaptchaEnterpriseProvider: class {},
}))
jest.mock('../firebaseApp.web', () => ({ firebaseApp: {} }))
jest.mock('../agentObservability', () => ({ appLogger: { captureError: jest.fn() } }))

describe('Web Resource App Check', () => {
  const originalFetch = globalThis.fetch
  let appCheck: typeof import('../resourceAppCheck.web')

  beforeEach(async () => {
    jest.resetModules()
    mockGetToken.mockReset().mockResolvedValue({ token: 'valid-token' })
    mockInitialize.mockReset().mockReturnValue({})
    mockFetch.mockReset().mockImplementation(async () => new Response('{}', { status: 200 }))
    globalThis.fetch = mockFetch
    Object.defineProperty(globalThis, '__DEV__', { value: true, configurable: true })
    appCheck = await import('../resourceAppCheck.web')
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  // Firestore asks an existing App Check for a token by itself, and each one is billed.
  it('does not start App Check to read online', async () => {
    await appCheck.resourceApiFetch('https://api.bible-strong.app/v1/bibles/LSG/books/1/chapters/1')

    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(mockInitialize).not.toHaveBeenCalled()
    expect(mockGetToken).not.toHaveBeenCalled()
  })

  it('starts App Check once, at the first token request', async () => {
    await expect(appCheck.getResourceAppCheckToken()).resolves.toBe('valid-token')
    await expect(appCheck.getResourceAppCheckToken()).resolves.toBe('valid-token')

    expect(mockInitialize).toHaveBeenCalledTimes(1)
    expect(mockInitialize).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ isTokenAutoRefreshEnabled: false })
    )
  })
})
