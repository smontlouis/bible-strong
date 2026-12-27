jest.mock('react-native-url-polyfill/auto', () => ({}))
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
}))
jest.mock('~helpers/runtimeConfig', () => ({ isPlaygroundEnabled: false }))
jest.mock('~helpers/storage', () => ({
  storage: { getString: jest.fn(), set: jest.fn() },
}))

const initializeLanguage = async (
  locale: string,
  cachedLanguage?: string,
  deviceLanguageAtSave?: string
) => {
  jest.resetModules()
  const originalOptions = new Intl.DateTimeFormat().resolvedOptions()
  jest
    .spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
    .mockReturnValue({ ...originalOptions, locale })
  const { storage } = await import('~helpers/storage')
  jest
    .mocked(storage.getString)
    .mockImplementation(key =>
      key === 'lang' ? cachedLanguage : key === 'lang.device' ? deviceLanguageAtSave : undefined
    )
  const { default: i18n, setI18n, getLanguage } = await import('../index')
  await setI18n()
  return { i18n, getLanguage, storage }
}

afterEach(() => jest.restoreAllMocks())

const SETTINGS_LABELS: Record<string, string> = {
  fr: 'Paramètres',
  en: 'Settings',
  es: 'Ajustes',
  pt: 'Configurações',
  de: 'Einstellungen',
  it: 'Impostazioni',
  nl: 'Instellingen',
}

it.each([
  ['fr-FR', 'fr'],
  ['fr-CA', 'fr'],
  ['en-US', 'en'],
  ['en-GB', 'en'],
  ['de-CH', 'de'],
  ['es-ES', 'es'],
  ['es-MX', 'es'],
  ['pt-BR', 'pt'],
  ['pt-PT', 'pt'],
  ['it-IT', 'it'],
  ['nl-BE', 'nl'],
  ['ar-EG', 'en'],
  ['ja-JP', 'en'],
])('starts in %s with the expected app language %s', async (locale, expected) => {
  const { i18n, getLanguage, storage } = await initializeLanguage(locale)
  expect(i18n.language).toBe(expected)
  expect(getLanguage()).toBe(expected)
  expect(i18n.t('settings.settings')).toBe(SETTINGS_LABELS[expected])
  expect(storage.set).toHaveBeenCalledWith('lang', expected)
  expect(storage.set).toHaveBeenCalledWith('lang.device', expected)
})

it.each([
  ['de-CH', 'fr'],
  ['fr-FR', 'en'],
])('preserves saved %s / %s preferences', async (locale, saved) => {
  const { i18n, getLanguage } = await initializeLanguage(locale, saved)
  expect(i18n.language).toBe(saved)
  expect(getLanguage()).toBe(saved)
})

it('keeps a language chosen in the app while the device language stays', async () => {
  const { getLanguage } = await initializeLanguage('de-CH', 'fr', 'de')
  expect(getLanguage()).toBe('fr')
})

it('follows a device or system-settings language changed since the last save', async () => {
  const { getLanguage, storage } = await initializeLanguage('es-ES', 'fr', 'fr')
  expect(getLanguage()).toBe('es')
  expect(storage.set).toHaveBeenCalledWith('lang', 'es')
  expect(storage.set).toHaveBeenCalledWith('lang.device', 'es')
})

it('treats two unsupported device languages as the same', async () => {
  const { getLanguage } = await initializeLanguage('ja-JP', 'fr', 'en')
  expect(getLanguage()).toBe('fr')
})

it('ignores an unsupported cached language', async () => {
  const { i18n, getLanguage } = await initializeLanguage('ja-JP', 'ja')
  expect(i18n.t('settings.settings')).toBe('Settings')
  expect(getLanguage()).toBe('en')
})

it('falls back to English when a translation is unavailable in French', async () => {
  const { i18n } = await initializeLanguage('fr-FR')
  i18n.addResource('en', 'translation', 'english-only-test', 'English fallback')
  expect(i18n.t('english-only-test')).toBe('English fallback')
})

it('falls back to English when a translation is missing in a new language', async () => {
  const { i18n } = await initializeLanguage('es-ES')
  i18n.addResource('en', 'translation', 'english-only-test', 'English fallback')
  expect(i18n.t('english-only-test')).toBe('English fallback')
})
