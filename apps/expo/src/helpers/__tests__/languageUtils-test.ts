import {
  ACTIVE_LANGUAGES,
  getDefaultBibleVersion,
  getResourceLanguageForAppLanguage,
} from '../languageUtils'

describe('interface languages', () => {
  it('reads resources in French for French and in English for every other language', () => {
    expect(ACTIVE_LANGUAGES.map(getResourceLanguageForAppLanguage)).toEqual([
      'fr',
      'en',
      'en',
      'en',
      'en',
      'en',
      'en',
    ])
  })

  it('opens a Bible in the interface language, KJV for an unknown one', () => {
    expect(ACTIVE_LANGUAGES.map(getDefaultBibleVersion)).toEqual([
      'LSG',
      'KJV',
      'RV1909',
      'BLIVRE',
      'LUTH1912',
      'RIV1927',
      'SV1917',
    ])
    expect(getDefaultBibleVersion('ja')).toBe('KJV')
  })
})
