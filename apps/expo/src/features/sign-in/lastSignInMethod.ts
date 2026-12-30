import { storage } from '~helpers/storage'

export type SignInMethod = 'apple' | 'google' | 'email'

const KEY = 'lastSignInMethod'

const PROVIDERS: Record<string, SignInMethod> = {
  'apple.com': 'apple',
  'google.com': 'google',
  password: 'email',
}

export const methodOfProvider = (provider?: string): SignInMethod | undefined =>
  provider ? PROVIDERS[provider] : undefined

/**
 * The way in used last on this device, so that a reader who comes back does not open a second
 * account beside the first. It outlives the sign-out and says nothing of whose account it was.
 */
export const readLastSignInMethod = (): SignInMethod | undefined => {
  const value = storage.getString(KEY)
  return value === 'apple' || value === 'google' || value === 'email' ? value : undefined
}

export const writeLastSignInMethod = (method: SignInMethod) => storage.set(KEY, method)
