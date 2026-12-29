import type { ImageSourcePropType } from 'react-native'

import type { ActiveLanguage } from '~helpers/languageUtils'

export const FLAG_SIZE = 24

/** The flags of `languageFlagSvgs.ts` as pictures: the only ones iOS puts in its own header. */
export const FLAG_IMAGES: Record<ActiveLanguage, ImageSourcePropType> = {
  fr: require('~assets/images/language-flags/fr.png'),
  en: require('~assets/images/language-flags/en.png'),
  es: require('~assets/images/language-flags/es.png'),
  pt: require('~assets/images/language-flags/pt.png'),
  de: require('~assets/images/language-flags/de.png'),
  it: require('~assets/images/language-flags/it.png'),
  nl: require('~assets/images/language-flags/nl.png'),
}
