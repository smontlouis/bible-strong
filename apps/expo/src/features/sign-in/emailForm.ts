/** The checks of the e-mail step, and what it says of the errors Firebase answers. */

export type EmailField = 'name' | 'email' | 'password'
export type FormErrors = Partial<Record<EmailField, string>>

/** Shortest password Firebase takes. */
export const PASSWORD_MIN_LENGTH = 6

const EMAIL = /^\S+@\S+\.\S+$/

const emailError = (email: string): string | undefined => {
  const address = email.trim()
  if (!address) return 'signIn.error.emailMissing'
  return EMAIL.test(address) ? undefined : 'signIn.error.emailInvalid'
}

type Values = { name: string; email: string; password: string }

const passwordError = (password: string, signUp: boolean): string | undefined => {
  if (!password) return signUp ? 'signIn.error.passwordShort' : 'signIn.error.passwordMissing'
  return signUp && password.length < PASSWORD_MIN_LENGTH ? 'signIn.error.passwordShort' : undefined
}

/** What to say under each field, by translation key; empty when the form can go. */
export const checkEmailForm = (
  values: Values,
  form: 'signIn' | 'signUp' | 'forgot'
): FormErrors => {
  const errors: FormErrors = {}
  if (form === 'signUp' && !values.name.trim()) errors.name = 'signIn.error.nameMissing'
  const email = emailError(values.email)
  if (email) errors.email = email
  if (form !== 'forgot') {
    const password = passwordError(values.password, form === 'signUp')
    if (password) errors.password = password
  }
  return errors
}

const errorCode = (error: unknown): string =>
  error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code)
    : ''

/** Where Firebase's answer is said: under the field it is about, or under the form's last one. */
export const authFormErrors = (
  error: unknown,
  form: 'signIn' | 'signUp' | 'forgot'
): FormErrors => {
  const last: EmailField = form === 'forgot' ? 'email' : 'password'
  switch (errorCode(error)) {
    case 'auth/user-not-found':
      if (form === 'forgot') return { email: 'signIn.error.noAccount' }
      return { password: 'signIn.error.credentials' }
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return { password: 'signIn.error.credentials' }
    case 'auth/email-already-in-use':
    case 'auth/account-exists-with-different-credential':
      return { email: 'signIn.error.emailTaken' }
    case 'auth/invalid-email':
      return { email: 'signIn.error.emailInvalid' }
    case 'auth/weak-password':
      return { password: 'signIn.error.passwordShort' }
    case 'auth/too-many-requests':
      return { [last]: 'signIn.error.tooMany' }
    case 'auth/network-request-failed':
      return { [last]: 'signIn.error.network' }
    default:
      return { [last]: 'signIn.error.unknown' }
  }
}
