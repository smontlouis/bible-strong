import { getDefaultStore, useAtom, useAtomValue, useSetAtom } from 'jotai'

import type { ResourceLanguage } from '~helpers/databaseTypes'
import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import { getLanguage } from '~i18n'
import { getResourceLanguageForAppLanguage, type ActiveLanguage } from '~helpers/languageUtils'
import useLanguage from '~helpers/useLanguage'

// Resources language state - each resource can have its own language
export type ResourcesLanguageState = {
  STRONG: ResourceLanguage
  DICTIONNAIRE: ResourceLanguage
  NAVE: ResourceLanguage
  MHY: ResourceLanguage
  TIMELINE: ResourceLanguage
}

// Resources follow the interface language: French in French, English in every other language.
const getDefaultResourcesLanguage = (): ResourcesLanguageState => {
  const defaultLang = getResourceLanguageForAppLanguage(getLanguage())
  return {
    STRONG: defaultLang,
    DICTIONNAIRE: defaultLang,
    NAVE: defaultLang,
    MHY: defaultLang,
    TIMELINE: defaultLang,
  }
}

// Jotai atom with MMKV persistence
export const resourcesLanguageAtom = atomWithAsyncStorage<ResourcesLanguageState>(
  'resourcesLanguage',
  getDefaultResourcesLanguage()
)

// The children's stories exist in every interface language, and follow it until another is chosen.
const kidsLanguageAtom = atomWithAsyncStorage<ActiveLanguage | null>('kidsLanguage', null, {
  mergeFromOtherPages: written => written,
})

export const useKidsLanguage = () => {
  const [chosen, setChosen] = useAtom(kidsLanguageAtom)
  const appLanguage = useLanguage()
  const setLanguage = (language: ActiveLanguage) =>
    setChosen(language === appLanguage ? null : language)
  return [chosen ?? appLanguage, setLanguage] as const
}

export const getKidsLanguage = () => getDefaultStore().get(kidsLanguageAtom) ?? getLanguage()

// React hooks
export const useResourceLanguage = (dbId: keyof ResourcesLanguageState) => {
  const [state, setState] = useAtom(resourcesLanguageAtom)
  const lang = state[dbId]
  const setLang = (newLang: ResourceLanguage) => {
    setState(prev => ({ ...prev, [dbId]: newLang }))
  }
  return [lang, setLang] as const
}

export const useResourcesLanguageValue = () => useAtomValue(resourcesLanguageAtom)
export const useSetResourcesLanguage = () => useSetAtom(resourcesLanguageAtom)

// For non-React contexts (memoize.ts, getSQLTransaction.ts)
// Synchronous access to the current value
export const getResourceLanguage = (dbId: keyof ResourcesLanguageState): ResourceLanguage => {
  const store = getDefaultStore()
  const state = store.get(resourcesLanguageAtom)
  return state[dbId]
}

// Reset all resources to a specific language
export const resetAllResourcesLanguage = (lang: ResourceLanguage) => {
  const store = getDefaultStore()
  store.set(resourcesLanguageAtom, {
    STRONG: lang,
    DICTIONNAIRE: lang,
    NAVE: lang,
    MHY: lang,
    TIMELINE: lang,
  })
  store.set(kidsLanguageAtom, null)
}
