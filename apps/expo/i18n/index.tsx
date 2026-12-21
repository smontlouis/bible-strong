import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import 'react-native-url-polyfill/auto'

import type { ActiveLanguage } from '~helpers/languageUtils'
import {
  DEFAULT_LANGUAGE,
  getResourceLanguageForAppLanguage,
  isActiveLanguage,
} from '~helpers/languageUtils'
import { isPlaygroundEnabled } from '~helpers/runtimeConfig'
import { storage } from '~helpers/storage'

const resources = {
  en: {
    translation: {
      ...require('./locales/en/translation.json'),
      ...require('./locales/en/translation_book.json'),
    },
  },
  fr: {
    translation: {
      ...require('./locales/fr/translation.json'),
      ...require('./locales/fr/translation_book.json'),
    },
  },
  es: {
    translation: {
      ...require('./locales/es/translation.json'),
      ...require('./locales/es/translation_book.json'),
    },
  },
  pt: {
    translation: {
      ...require('./locales/pt/translation.json'),
      ...require('./locales/pt/translation_book.json'),
    },
  },
  de: {
    translation: {
      ...require('./locales/de/translation.json'),
      ...require('./locales/de/translation_book.json'),
    },
  },
  it: {
    translation: {
      ...require('./locales/it/translation.json'),
      ...require('./locales/it/translation_book.json'),
    },
  },
  nl: {
    translation: {
      ...require('./locales/nl/translation.json'),
      ...require('./locales/nl/translation_book.json'),
    },
  },
} satisfies Record<ActiveLanguage, { translation: Record<string, string> }>

const getDeviceLanguage = (): ActiveLanguage => {
  const locale = Intl.DateTimeFormat().resolvedOptions().locale
  const language = locale.split('-')[0]

  return isActiveLanguage(language) ? language : DEFAULT_LANGUAGE
}

const languageTag = getDeviceLanguage()

// The device language when the app language was last saved. A later change of the device
// language, or of the app's own language in the system settings (iOS, Android 13+), wins over
// the saved one; a choice made in the app holds as long as the device language stays.
const DEVICE_LANGUAGE_KEY = 'lang.device'

export const detectAppLanguage = (
  cachedLanguage: string | undefined,
  deviceLanguageAtSave: string | undefined,
  deviceLanguage: ActiveLanguage
): ActiveLanguage => {
  if (!cachedLanguage || !isActiveLanguage(cachedLanguage)) return deviceLanguage
  if (deviceLanguageAtSave && deviceLanguageAtSave !== deviceLanguage) return deviceLanguage
  return cachedLanguage
}

const languageDetector = {
  type: 'languageDetector' as const,
  async: false,
  init: () => {},
  detect: () => {
    try {
      return detectAppLanguage(
        storage.getString('lang'),
        storage.getString(DEVICE_LANGUAGE_KEY),
        languageTag
      )
    } catch (error) {
      console.warn('[i18n] Failed to read cached language from MMKV:', error)
      return languageTag
    }
  },
  cacheUserLanguage: (language: string) => {
    if (isPlaygroundEnabled) return

    try {
      storage.set('lang', language)
      storage.set(DEVICE_LANGUAGE_KEY, languageTag)
    } catch (error) {
      console.warn('[i18n] Failed to cache language in MMKV:', error)
    }
  },
}

// On the Web, the page's language tells the browser what language its text is in. Left at English,
// Edge offered to translate the French Bible and turned « bras » into « soutiens-gorges ».
const syncDocumentLanguage = (language: string) => {
  if (typeof document === 'undefined') return
  document.documentElement.lang = isActiveLanguage(language) ? language : DEFAULT_LANGUAGE
}

// Registered before init, which emits the first languageChanged.
i18n.on('languageChanged', syncDocumentLanguage)

// Init at module level so the promise is already resolved when useAppLoad awaits it.
// Resources are already in memory (require'd above) and languageDetector is synchronous.
const initPromise = i18n
  .use(initReactI18next)
  // @ts-ignore
  .use(languageDetector)
  .init({
    resources,
    fallbackLng: DEFAULT_LANGUAGE,
    returnEmptyString: false,
    keySeparator: false,
    interpolation: {
      escapeValue: false,
    },
    cleanCode: true,
  })

export const setI18n = () => initPromise

/**
 * Get the current language code
 * Returns the i18n language if set, otherwise falls back to device language tag
 */
export const getLanguage = (): ActiveLanguage => {
  const lang = i18n.language || languageTag
  return isActiveLanguage(lang) ? lang : DEFAULT_LANGUAGE
}

export default i18n

/**
 * The language that study resources (lexicons, dictionaries, commentaries…) default to for the
 * current interface language: French for French, English for every other language.
 */
export const getAppResourceLanguage = () => getResourceLanguageForAppLanguage(getLanguage())
