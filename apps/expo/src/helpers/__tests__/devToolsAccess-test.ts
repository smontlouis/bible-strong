import type { RootState } from '~redux/modules/reducer'

import { hasDevToolsAccount, selectDevToolsEnabled } from '../devToolsAccess'

const state = (id: string, email: string) => ({ user: { id, email } }) as unknown as RootState

describe('hasDevToolsAccount', () => {
  it('knows the accounts of the list, whatever the case', () => {
    expect(hasDevToolsAccount({ id: 'a', email: 'test@test.com' })).toBe(true)
    expect(hasDevToolsAccount({ id: 'a', email: 'S.Montlouis.Calixte@Gmail.com' })).toBe(true)
  })

  it('refuses any other account, and a visitor', () => {
    expect(hasDevToolsAccount({ id: 'a', email: 'reader@example.com' })).toBe(false)
    expect(hasDevToolsAccount({ id: 'a', email: 'xtest@test.com' })).toBe(false)
    expect(hasDevToolsAccount({ id: 'a', email: '' })).toBe(false)
    expect(hasDevToolsAccount({ id: '', email: 'test@test.com' })).toBe(false)
  })
})

describe('selectDevToolsEnabled', () => {
  const runtime = globalThis as typeof globalThis & { __DEV__: boolean }
  const isDev = runtime.__DEV__
  afterEach(() => {
    runtime.__DEV__ = isDev
  })

  it('opens the tools to everyone in development, to the listed accounts elsewhere', () => {
    runtime.__DEV__ = true
    expect(selectDevToolsEnabled(state('', ''))).toBe(true)
    runtime.__DEV__ = false
    expect(selectDevToolsEnabled(state('', ''))).toBe(false)
    expect(selectDevToolsEnabled(state('a', 'reader@example.com'))).toBe(false)
    expect(selectDevToolsEnabled(state('a', 'test@test.com'))).toBe(true)
  })
})
