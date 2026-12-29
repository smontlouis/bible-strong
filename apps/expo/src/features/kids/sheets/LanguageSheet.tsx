// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'

import Box from '~common/ui/Box'
import LanguageFlag from '~features/bible/LanguageFlag'
import { ACTIVE_LANGUAGES, LANGUAGE_NAMES, type ActiveLanguage } from '~helpers/languageUtils'
import { useKidsLanguage } from '~state/resourcesLanguage'

import { useKidsSheet } from '../KidsSheet'
import { KIDS } from '../kidsTheme'
import { KidsIcon, KidsText } from '../KidsUi'
import { useKidsCatalog, useKidsToldLanguages } from '../useKidsCatalog'

/** The language the stories are read in, whatever the one of the app. */
const LanguageSheet = () => {
  const { t } = useTranslation()
  const sheet = useKidsSheet()
  const [current, setLanguage] = useKidsLanguage()
  const told = useKidsToldLanguages()
  const total = useKidsCatalog().data?.stories.length ?? 0
  /** A language with a few voices only says how many: the others are read, not heard. */
  const voiceOf = (language: ActiveLanguage) => {
    const count = told?.get(language)
    if (!count) return undefined
    const voice = t('kids.language.told')
    return count < total ? `${voice} · ${t('kids.stories', { count })}` : voice
  }
  return (
    <Box>
      <KidsText
        accessibilityRole="header"
        face="heavy"
        size={28}
        className="pl-[22px] pr-[70px] pt-[24px] pb-[8px]"
      >
        {t('kids.language.title')}
      </KidsText>
      {ACTIVE_LANGUAGES.map(language => (
        <Pressable
          key={language}
          accessibilityRole="button"
          accessibilityState={{ selected: language === current }}
          onPress={() => {
            sheet.close()
            setLanguage(language)
          }}
          className="flex-row items-center gap-[14px] px-[22px] min-h-[58px]"
        >
          <LanguageFlag language={language} size={34} />
          <Box className="flex-1">
            <KidsText face="title" size={18}>
              {LANGUAGE_NAMES[language]}
            </KidsText>
            {voiceOf(language) && (
              <KidsText size={14} color={KIDS.soft}>
                {voiceOf(language)}
              </KidsText>
            )}
          </Box>
          {language === current && <KidsIcon name="check" color={KIDS.orange} weight={3} />}
        </Pressable>
      ))}
    </Box>
  )
}

export default LanguageSheet
