import { identifyAnalyticsUser, trackAnalyticsEvent } from './analytics'
import { takeAccountEntryOrigin } from './accountEntryOrigin'
import * as Sentry from '@sentry/react-native'
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAdditionalUserInfo,
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  type AuthCredential,
  type User,
} from 'firebase/auth'

import { doc, firebaseDb, getDoc, setDoc } from '~helpers/firebase'
import i18n from '~i18n'
import type { AppDispatch } from '~redux/store'
import {
  AccountEntryAttemptCoordinator,
  classifyAccountEntry,
  createUnresolvedAccountEntryRepository,
  preserveUnresolvedAccountEntryClassification,
  type AccountEntryClassification,
  type AccountEntryOperation,
} from './accountEntry'
import { appLogger } from './agentObservability'
import { runAllCleanups } from './cleanupRegistry'
import { firebaseApp } from './firebaseApp.web'
import { PROVIDER_SIGN_IN_CANCELLED, signInWithProvider } from './providerSignIn'
import { storage } from './storage'
import { toast } from './toast'
import { tokenManager } from './TokenManager'

export type FireAuthProfile = {
  id: string
  email: string
  displayName: string
  photoURL: string
  provider: string
  emailVerified: boolean
  createdAt: string | null
}

type OnLoginCallback = (payload: {
  profile: FireAuthProfile
  accountEntryClassification: AccountEntryClassification
}) => void
type OnUserChangeCallback = (profile: FireAuthProfile) => void
type VoidCallback = () => void
type LogoutCallback = () => void | Promise<void>
type AuthErrorCallback = (error: unknown) => void
type AccountEntryProvider = 'apple.com' | 'google.com' | 'password' | 'custom-token'

const getErrorCode = (error: unknown) =>
  error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code)
    : undefined

export class WebFireAuth {
  user: User | null = null
  profile: FireAuthProfile | null = null
  onUserChange: OnUserChangeCallback | null = null
  onLogout: LogoutCallback | null = null
  /** Firebase reports no user at launch while the store may still show an account. */
  onSignedOut: VoidCallback | null = null
  isLoggingOut = false
  onEmailVerified: VoidCallback | null = null
  onLogin: OnLoginCallback | null = null
  onError: AuthErrorCallback | null = null
  previousEmailVerified = false
  accountEntryAttempts = new AccountEntryAttemptCoordinator()
  unresolvedAccountEntries = createUnresolvedAccountEntryRepository(storage)

  private beginAccountEntryAttempt(
    operation: AccountEntryOperation,
    provider: AccountEntryProvider
  ) {
    const startedAt = Date.now()
    const attempt = this.accountEntryAttempts.begin(operation)
    appLogger.info('sync', 'account_entry.authentication_started', {
      lifecycleState: 'authenticating',
      operation,
      provider,
    })

    return {
      complete: (result: { userId: string; credentialIsNewUser?: boolean }) => {
        const classification = classifyAccountEntry({
          operation,
          credentialIsNewUser: result.credentialIsNewUser,
        })
        attempt.complete(result)
        void identifyAnalyticsUser(result.userId)
        if (classification === 'new-account' || classification === 'existing-account') {
          void trackAnalyticsEvent(classification === 'new-account' ? 'signed_up' : 'logged_in', {
            method: provider,
          })
          if (takeAccountEntryOrigin() === 'strobi') {
            void trackAnalyticsEvent('assistant_sign_in', {
              step: 'done',
              method: provider,
              new_account: classification === 'new-account',
            })
          }
        }
        appLogger.info('sync', 'account_entry.authentication_completed', {
          lifecycleState: 'classified',
          operation,
          provider,
          classification,
          durationMs: Date.now() - startedAt,
        })
      },
      fail: () => attempt.fail(),
    }
  }

  async init(
    onLogin: OnLoginCallback,
    onUserChange: OnUserChangeCallback,
    onLogout: LogoutCallback,
    onEmailVerified: VoidCallback,
    onError: AuthErrorCallback,
    _dispatch: AppDispatch,
    onSignedOut?: VoidCallback
  ) {
    this.onLogin = onLogin
    this.onUserChange = onUserChange
    this.onLogout = onLogout
    this.onSignedOut = onSignedOut ?? null
    this.onEmailVerified = onEmailVerified
    this.onError = onError

    onAuthStateChanged(getAuth(firebaseApp), async user => {
      if (!user) {
        void identifyAnalyticsUser(null)
        const wasAuthenticated = Boolean(this.user)
        this.user = null
        this.profile = null
        this.previousEmailVerified = false
        if (wasAuthenticated) {
          runAllCleanups()
          tokenManager.reset()
          Sentry.getCurrentScope().setUser(null)
          this.onLogout?.()
        } else {
          // A browser may be shared, so a session ended in use signs out above; at launch the
          // store keeps the account it shows, for the reader to sign in again.
          this.onSignedOut?.()
        }
        return
      }

      const accountEntryClassification = preserveUnresolvedAccountEntryClassification({
        classification: await this.accountEntryAttempts.classifyAuthenticatedUser(user.uid),
        userId: user.uid,
        repository: this.unresolvedAccountEntries,
      })
      const primaryProvider = user.providerData[0]
      const emailVerified = primaryProvider?.providerId !== 'password' || user.emailVerified
      const profile: FireAuthProfile = {
        id: user.uid,
        email: user.email ?? '',
        displayName: primaryProvider?.displayName ?? user.displayName ?? '',
        photoURL: primaryProvider?.photoURL ?? user.photoURL ?? '',
        provider: primaryProvider?.providerId ?? '',
        emailVerified,
        createdAt: user.metadata.creationTime ?? null,
      }

      try {
        const userDocument = await getDoc(doc(firebaseDb, 'users', user.uid))
        if (userDocument.exists()) {
          const data = userDocument.data()
          if (data && typeof data.displayName === 'string') profile.displayName = data.displayName
          if (data && typeof data.photoURL === 'string') profile.photoURL = data.photoURL
        }
      } catch (error) {
        appLogger.warn('sync', 'web_auth.profile_read_failed', { error })
      }

      if (!this.user) {
        this.user = user
        this.profile = profile
        this.previousEmailVerified = emailVerified
        void identifyAnalyticsUser(profile.id)
        this.onLogin?.({ profile, accountEntryClassification })
        Sentry.getCurrentScope().setUser(profile)
        return
      }

      this.profile = profile
      this.onUserChange?.(profile)
      if (!this.previousEmailVerified && emailVerified) this.onEmailVerified?.()
      this.previousEmailVerified = emailVerified
    })
  }

  private providerLogin = async (provider: GoogleAuthProvider | OAuthProvider) => {
    const providerId = provider.providerId as AccountEntryProvider
    const attempt = this.beginAccountEntryAttempt('provider-sign-in', providerId)
    try {
      const result = await signInWithProvider(getAuth(firebaseApp), provider)
      attempt.complete({ userId: result.user.uid, credentialIsNewUser: result.isNewUser })
      return true
    } catch (error) {
      attempt.fail()
      if (getErrorCode(error) !== PROVIDER_SIGN_IN_CANCELLED) this.onError?.(error)
      return false
    }
  }

  googleLogin = () => this.providerLogin(new GoogleAuthProvider())
  appleLogin = () => this.providerLogin(new OAuthProvider('apple.com'))

  onCredentialSuccess = async (_credential: AuthCredential, resolve: (value: boolean) => void) =>
    resolve(false)

  /**
   * The ways in answer true once the reader is known, while the account opens. `onError` takes the
   * error in place of the app's own message: the sign-in page says it under the field.
   */
  login = async (email: string, password: string, onError = this.onError): Promise<boolean> => {
    const attempt = this.beginAccountEntryAttempt('email-login', 'password')
    try {
      const credential = await signInWithEmailAndPassword(
        getAuth(firebaseApp),
        email.trim(),
        password.trim()
      )
      attempt.complete({
        userId: credential.user.uid,
        credentialIsNewUser: getAdditionalUserInfo(credential)?.isNewUser,
      })
      return true
    } catch (error) {
      attempt.fail()
      onError?.(error)
      return false
    }
  }

  /** Says whether the link left. `onError` takes the error in place of the app's own message. */
  resetPassword = async (email: string, onError = this.onError): Promise<boolean> => {
    try {
      await sendPasswordResetEmail(getAuth(firebaseApp), email)
      return true
    } catch (error) {
      onError?.(error)
      return false
    }
  }

  register = async (
    username: string,
    email: string,
    password: string,
    onError = this.onError
  ): Promise<boolean> => {
    const attempt = this.beginAccountEntryAttempt('email-registration', 'password')
    try {
      const credential = await createUserWithEmailAndPassword(getAuth(firebaseApp), email, password)
      attempt.complete({
        userId: credential.user.uid,
        credentialIsNewUser: getAdditionalUserInfo(credential)?.isNewUser,
      })
      await Promise.all([
        updateProfile(credential.user, { displayName: username }),
        setDoc(
          doc(firebaseDb, 'users', credential.user.uid),
          { displayName: username },
          { merge: true }
        ),
        sendEmailVerification(credential.user),
      ])
      return true
    } catch (error) {
      attempt.fail()
      onError?.(error)
      return false
    }
  }

  /** Says whether the mail left; a failure is told to the reader here, a success by the caller. */
  sendEmailVerification = async (): Promise<boolean> => {
    const user = getAuth(firebaseApp).currentUser
    try {
      if (!user) throw new Error('No signed-in user')
      await sendEmailVerification(user)
      return true
    } catch (error) {
      if (getErrorCode(error) === 'auth/too-many-requests') {
        toast.error(i18n.t('Un mail a déjà été envoyé. Réessayez plus tard'))
      } else {
        toast.error(i18n.t("Impossible d'envoyer l'email"))
      }
      return false
    }
  }

  updateDisplayName = async (displayName: string) => {
    const user = getAuth(firebaseApp).currentUser
    if (!user) return false
    try {
      await Promise.all([
        updateProfile(user, { displayName }),
        setDoc(doc(firebaseDb, 'users', user.uid), { displayName }, { merge: true }),
      ])
      return true
    } catch (error) {
      Sentry.captureException(error)
      return false
    }
  }

  updatePhotoURL = async (photoURL: string) => {
    const user = getAuth(firebaseApp).currentUser
    if (!user) return false
    try {
      await Promise.all([
        updateProfile(user, { photoURL }),
        setDoc(doc(firebaseDb, 'users', user.uid), { photoURL }, { merge: true }),
      ])
      return true
    } catch (error) {
      Sentry.captureException(error)
      return false
    }
  }

  changePassword = async (currentPassword: string, newPassword: string) => {
    const user = getAuth(firebaseApp).currentUser
    if (!user?.email) return false
    try {
      await reauthenticateWithCredential(
        user,
        EmailAuthProvider.credential(user.email, currentPassword)
      )
      await updatePassword(user, newPassword)
      return true
    } catch (error) {
      this.onError?.(error)
      return false
    }
  }

  loginWithCustomToken = async (token: string): Promise<boolean> => {
    if (!__DEV__) return false
    const attempt = this.beginAccountEntryAttempt('email-login', 'custom-token')
    try {
      const credential = await signInWithCustomToken(getAuth(firebaseApp), token)
      attempt.complete({ userId: credential.user.uid })
      return true
    } catch (error) {
      attempt.fail()
      this.onError?.(error)
      return false
    }
  }

  logout = async () => {
    this.isLoggingOut = true
    const hadUser = Boolean(this.user)
    try {
      await signOut(getAuth(firebaseApp))
      void identifyAnalyticsUser(null)
      if (this.user) {
        runAllCleanups()
        this.user = null
        this.profile = null
        this.previousEmailVerified = false
        tokenManager.reset()
        Sentry.getCurrentScope().setUser(null)
        this.onLogout?.()
      } else if (!hadUser) {
        // A lost session: Firebase held no user, so no sign-out event forgets the account shown.
        runAllCleanups()
        await this.onLogout?.()
      }
    } finally {
      this.isLoggingOut = false
    }
    toast(i18n.t('Vous êtes déconnecté.'))
  }

  checkEmailVerification = async () => {
    const user = getAuth(firebaseApp).currentUser
    if (!user) return false
    await reload(user)
    if (user.emailVerified && !this.previousEmailVerified) {
      this.previousEmailVerified = true
      this.onEmailVerified?.()
    }
    return user.emailVerified
  }
}

export default new WebFireAuth()
