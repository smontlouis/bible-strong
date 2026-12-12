import { selectDefaultStrongBibleVersionId } from '../user'

const mockLanguage = { current: 'en' }
jest.mock('i18next', () => ({
  __esModule: true,
  default: {
    get language() {
      return mockLanguage.current
    },
  },
}))

const stateWith = (settings: Record<string, unknown>) =>
  ({ user: { bible: { settings } } }) as never

describe('selectDefaultStrongBibleVersionId (#608)', () => {
  beforeEach(() => {
    mockLanguage.current = 'en'
  })

  it('keeps the Strong Bible the reader picked', () => {
    expect(
      selectDefaultStrongBibleVersionId(
        stateWith({ defaultBibleVersion: 'KJV', defaultStrongBibleVersionId: 'NASB2020' })
      )
    ).toBe('NASB2020')
  })

  it('gives an English reader an English Strong Bible when none was picked', () => {
    expect(selectDefaultStrongBibleVersionId(stateWith({ defaultBibleVersion: 'NIV' }))).toBe('KJV')
  })

  it('gives a French reader LSG when none was picked', () => {
    expect(selectDefaultStrongBibleVersionId(stateWith({ defaultBibleVersion: 'BDS' }))).toBe('LSG')
  })

  it('follows the app language when no reading Bible is set', () => {
    expect(selectDefaultStrongBibleVersionId(stateWith({}))).toBe('KJV')
    mockLanguage.current = 'fr'
    expect(selectDefaultStrongBibleVersionId(stateWith({}))).toBe('LSG')
  })
})
