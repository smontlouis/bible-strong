import { shareAccountLanguage } from '../useAccountLanguage'

jest.mock('~helpers/firebase', () => ({ doc: jest.fn(), firebaseDb: {}, setDoc: jest.fn() }))
jest.mock('~helpers/useLogin', () => jest.fn())
jest.mock('~i18n', () => ({ getLanguage: () => 'fr' }))
jest.mock('~helpers/storage', () => ({ storage: { getString: jest.fn(), set: jest.fn() } }))

const memory = () => {
  const values = new Map<string, string>()
  return {
    getString: (key: string) => values.get(key),
    set: (key: string, value: string) => void values.set(key, value),
  }
}

describe('shareAccountLanguage', () => {
  it('writes the language of an account once per language on a device', async () => {
    const write = jest.fn(() => Promise.resolve())
    const store = memory()
    await shareAccountLanguage('uid-1', 'fr', write, store)
    await shareAccountLanguage('uid-1', 'fr', write, store)
    expect(write).toHaveBeenCalledTimes(1)
    await shareAccountLanguage('uid-1', 'en', write, store)
    expect(write).toHaveBeenLastCalledWith('uid-1', 'en')
    await shareAccountLanguage('uid-2', 'en', write, store)
    expect(write).toHaveBeenCalledTimes(3)
  })

  it('tries again next time when the write fails', async () => {
    const store = memory()
    await expect(
      shareAccountLanguage('uid-1', 'fr', () => Promise.reject(new Error('offline')), store)
    ).rejects.toThrow()
    const write = jest.fn(() => Promise.resolve())
    await shareAccountLanguage('uid-1', 'fr', write, store)
    expect(write).toHaveBeenCalledTimes(1)
  })
})
