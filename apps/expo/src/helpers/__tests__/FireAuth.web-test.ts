let mockAuthStateListener: ((user: unknown) => Promise<void>) | undefined

const mockRunAllCleanups = jest.fn()
const mockTokenReset = jest.fn()
const mockSetSentryUser = jest.fn()

jest.mock('firebase/auth', () => ({
  EmailAuthProvider: { credential: jest.fn() },
  GoogleAuthProvider: jest.fn(),
  OAuthProvider: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  getAdditionalUserInfo: jest.fn(),
  getAuth: jest.fn(() => ({})),
  onAuthStateChanged: jest.fn((_auth, listener) => {
    mockAuthStateListener = listener
  }),
  reauthenticateWithCredential: jest.fn(),
  reload: jest.fn(),
  sendEmailVerification: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  signInWithCustomToken: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signInWithPopup: jest.fn(),
  signOut: jest.fn(),
  updatePassword: jest.fn(),
  updateProfile: jest.fn(),
}))

jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  getCurrentScope: () => ({ setUser: mockSetSentryUser }),
}))

jest.mock('~helpers/firebase', () => ({
  doc: jest.fn(),
  firebaseDb: {},
  getDoc: jest.fn(async () => ({ exists: () => false })),
  setDoc: jest.fn(),
}))

jest.mock('~i18n', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}))

jest.mock('../agentObservability', () => ({
  appLogger: {
    info: jest.fn(),
    warn: jest.fn(),
  },
}))

jest.mock('../cleanupRegistry', () => ({ runAllCleanups: mockRunAllCleanups }))
jest.mock('../firebaseApp.web', () => ({ firebaseApp: {} }))
jest.mock('../storage', () => ({
  storage: {
    getString: jest.fn(),
    remove: jest.fn(),
    set: jest.fn(),
  },
}))
jest.mock('../toast', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}))
jest.mock('../TokenManager', () => ({ tokenManager: { reset: mockTokenReset } }))

describe('WebFireAuth auth-state cleanup', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockAuthStateListener = undefined
  })

  it('clears account state once when an authenticated browser session becomes null', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { WebFireAuth } = require('../FireAuth.web') as typeof import('../FireAuth.web')
    const fireAuth = new WebFireAuth()
    const onLogin = jest.fn()
    const onLogout = jest.fn()

    await fireAuth.init(onLogin, jest.fn(), onLogout, jest.fn(), jest.fn(), {} as never)

    const listener = mockAuthStateListener
    expect(listener).toBeDefined()
    await listener?.({
      uid: 'user-1',
      email: 'reader@example.test',
      emailVerified: true,
      displayName: 'Reader',
      photoURL: null,
      metadata: { creationTime: 'today' },
      providerData: [{ providerId: 'password', displayName: 'Reader', photoURL: null }],
    })

    expect(onLogin).toHaveBeenCalledTimes(1)
    await listener?.(null)
    await listener?.(null)

    expect(mockRunAllCleanups).toHaveBeenCalledTimes(1)
    expect(mockTokenReset).toHaveBeenCalledTimes(1)
    expect(mockSetSentryUser).toHaveBeenLastCalledWith(null)
    expect(onLogout).toHaveBeenCalledTimes(1)
    expect(fireAuth.user).toBeNull()
    expect(fireAuth.profile).toBeNull()
  })
})

describe('WebFireAuth verification mail', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const auth = require('firebase/auth') as Record<string, jest.Mock>
  const { toast } = require('../toast') as { toast: { error: jest.Mock } }
  const { WebFireAuth } = require('../FireAuth.web') as typeof import('../FireAuth.web')
  /* eslint-enable @typescript-eslint/no-require-imports */

  beforeEach(() => {
    jest.clearAllMocks()
    auth.getAuth.mockReturnValue({ currentUser: { uid: 'user-1' } })
  })
  afterEach(() => auth.getAuth.mockReturnValue({}))

  it('says that the mail left', async () => {
    auth.sendEmailVerification.mockResolvedValueOnce(undefined)
    await expect(new WebFireAuth().sendEmailVerification()).resolves.toBe(true)
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('tells the reader when Firebase refuses to send another so soon', async () => {
    auth.sendEmailVerification.mockRejectedValueOnce({ code: 'auth/too-many-requests' })
    await expect(new WebFireAuth().sendEmailVerification()).resolves.toBe(false)
    expect(toast.error).toHaveBeenCalledWith('Un mail a déjà été envoyé. Réessayez plus tard')
  })

  it('does not claim a mail was sent once the session is gone', async () => {
    auth.getAuth.mockReturnValue({ currentUser: null })
    await expect(new WebFireAuth().sendEmailVerification()).resolves.toBe(false)
    expect(auth.sendEmailVerification).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith("Impossible d'envoyer l'email")
  })
})

describe('WebFireAuth errors of the sign-in page', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { WebFireAuth } = require('../FireAuth.web') as typeof import('../FireAuth.web')
  const firebaseAuth = require('firebase/auth') as Record<string, jest.Mock>
  /* eslint-enable @typescript-eslint/no-require-imports */
  const refusal = { code: 'auth/invalid-credential' }

  const signInPageOver = () => {
    const fireAuth = new WebFireAuth()
    const appMessage = jest.fn()
    fireAuth.onError = appMessage
    return { fireAuth, appMessage, pageMessage: jest.fn() }
  }

  beforeEach(() => jest.clearAllMocks())

  it('hands them to the page in place of the app message', async () => {
    firebaseAuth.signInWithEmailAndPassword.mockRejectedValueOnce(refusal)
    firebaseAuth.createUserWithEmailAndPassword.mockRejectedValueOnce(refusal)
    firebaseAuth.sendPasswordResetEmail.mockRejectedValueOnce(refusal)
    const { fireAuth, appMessage, pageMessage } = signInPageOver()

    await expect(fireAuth.login('a@b.fr', 'secret', pageMessage)).resolves.toBe(false)
    await expect(fireAuth.register('A', 'a@b.fr', 'secret', pageMessage)).resolves.toBe(false)
    await expect(fireAuth.resetPassword('a@b.fr', pageMessage)).resolves.toBe(false)

    expect(pageMessage.mock.calls).toEqual([[refusal], [refusal], [refusal]])
    expect(appMessage).not.toHaveBeenCalled()
  })

  it('keeps the app message for whoever does not take them', async () => {
    firebaseAuth.sendPasswordResetEmail.mockRejectedValueOnce(refusal)
    const { fireAuth, appMessage } = signInPageOver()

    await expect(fireAuth.resetPassword('a@b.fr')).resolves.toBe(false)
    expect(appMessage).toHaveBeenCalledWith(refusal)
  })

  it('says that the reset link left, without a message of its own', async () => {
    firebaseAuth.sendPasswordResetEmail.mockResolvedValueOnce(undefined)
    const { fireAuth, appMessage, pageMessage } = signInPageOver()

    await expect(fireAuth.resetPassword('a@b.fr', pageMessage)).resolves.toBe(true)
    expect(pageMessage).not.toHaveBeenCalled()
    expect(appMessage).not.toHaveBeenCalled()
  })
})
