import { CONFESSIONS_BUNDLED, loadBundledConfessions } from '../content/bundledConfessions'
import { selectConfessionsOpen } from '../confessionsAccess'

const isOpenFor = (email: string) => selectConfessionsOpen({ user: { id: 'uid', email } } as never)

describe('who sees « Une foi, des traditions »', () => {
  const setDev = (value: boolean) => Object.assign(globalThis, { __DEV__: value })
  afterEach(() => setDev(false))

  it('is closed to readers in the published app, and open to the accounts with the dev tools', () => {
    setDev(false)
    expect(isOpenFor('reader@example.com')).toBe(false)
    expect(isOpenFor('test@test.com')).toBe(true)
  })

  it('is open in development builds', () => {
    setDev(true)
    expect(isOpenFor('reader@example.com')).toBe(true)
  })

  it('has its French text on phones, and none on the Web', () => {
    expect(CONFESSIONS_BUNDLED).toBe(true)
    expect(loadBundledConfessions()?.doctrines.length).toBeGreaterThan(0)
    const web = jest.requireActual('../content/bundledConfessions.web')
    expect(web.CONFESSIONS_BUNDLED).toBe(false)
    expect(web.loadBundledConfessions()).toBeNull()
  })
})
