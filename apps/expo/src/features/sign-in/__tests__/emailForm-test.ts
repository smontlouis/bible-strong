import french from '../../../../i18n/locales/fr/translation.json'
import { authFormErrors, checkEmailForm } from '../emailForm'

const values = { name: 'Marie', email: ' marie@exemple.fr ', password: 'motdepasse' }

describe('checkEmailForm', () => {
  it('lets a complete form go, spaces around the address included', () => {
    expect(checkEmailForm(values, 'signIn')).toEqual({})
    expect(checkEmailForm(values, 'signUp')).toEqual({})
    expect(checkEmailForm(values, 'forgot')).toEqual({})
  })

  it('asks only for what the form shows', () => {
    const empty = { name: '', email: '', password: '' }

    expect(Object.keys(checkEmailForm(empty, 'signUp')).sort()).toEqual([
      'email',
      'name',
      'password',
    ])
    expect(Object.keys(checkEmailForm(empty, 'signIn')).sort()).toEqual(['email', 'password'])
    expect(Object.keys(checkEmailForm(empty, 'forgot'))).toEqual(['email'])
  })

  it('refuses an address without a domain', () => {
    expect(checkEmailForm({ ...values, email: 'marie@exemple' }, 'forgot')).toEqual({
      email: 'signIn.error.emailInvalid',
    })
  })

  it('asks for a long enough password only for a new account', () => {
    const short = { ...values, password: 'abc' }

    expect(checkEmailForm(short, 'signUp')).toEqual({ password: 'signIn.error.passwordShort' })
    expect(checkEmailForm(short, 'signIn')).toEqual({})
  })
})

describe('authFormErrors', () => {
  const codes = [
    'auth/user-not-found',
    'auth/wrong-password',
    'auth/invalid-credential',
    'auth/email-already-in-use',
    'auth/invalid-email',
    'auth/weak-password',
    'auth/too-many-requests',
    'auth/network-request-failed',
    'auth/something-new',
  ]

  it('says something of every error, in words the app has', () => {
    for (const form of ['signIn', 'signUp', 'forgot'] as const) {
      for (const code of codes) {
        const messages = Object.values(authFormErrors({ code }, form))
        expect(messages).toHaveLength(1)
        expect(french).toHaveProperty([messages[0]!])
      }
    }
    expect(authFormErrors(new Error('no code'), 'signIn')).toEqual({
      password: 'signIn.error.unknown',
    })
  })

  it('does not tell a stranger which addresses have an account', () => {
    expect(authFormErrors({ code: 'auth/user-not-found' }, 'signIn')).toEqual(
      authFormErrors({ code: 'auth/wrong-password' }, 'signIn')
    )
  })

  it('says it under the address when no password is asked', () => {
    expect(authFormErrors({ code: 'auth/network-request-failed' }, 'forgot')).toEqual({
      email: 'signIn.error.network',
    })
    expect(authFormErrors({ code: 'auth/email-already-in-use' }, 'signUp')).toEqual({
      email: 'signIn.error.emailTaken',
    })
  })
})
