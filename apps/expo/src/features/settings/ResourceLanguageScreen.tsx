import React, { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { useDispatch } from 'react-redux'
import { useAtom } from 'jotai'
import { Pressable, type TextStyle, type ViewStyle } from 'react-native'
import Animated, { type AnimatedStyle } from 'react-native-reanimated'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors, type Universe } from '~themes/universeColors'
import DropdownMenu from '~common/DropdownMenu'
import DictionnaryIcon from '~common/DictionnaryIcon'
import Header from '~common/Header'
import LexiqueIcon from '~common/LexiqueIcon'
import NaveIcon from '~common/NaveIcon'
import Container from '~common/ui/Container'
import Box, { HStack, VStack, usePageBottomInset } from '~common/ui/Box'
import { usePageEndRoom } from '~features/app-switcher/usePageEndRoom'
import Card from '~common/ui/Card'
import IconTile, { ICON_TILE_SIZE } from '~common/ui/IconTile'
import ListSection, { ListRow, ListSectionTitle, ListSeparator } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import ScrollView from '~common/ui/ScrollView'
import { FeatherIcon } from '~common/ui/Icon'
import { radii } from '~common/ui/surfaces'
import {
  resetCompareVersion,
  setDefaultBibleVersion,
  setDefaultStrongBibleVersion,
} from '~redux/modules/user'
import { getLanguageDefaultStrongBibleVersionId } from '~helpers/strongBiblePublications'
import { KIDS } from '~features/kids/kidsTheme'
import { KidsIcon } from '~features/kids/KidsUi'
import {
  resourcesLanguageAtom,
  useKidsLanguage,
  resetAllResourcesLanguage,
  type ResourcesLanguageState,
} from 'src/state/resourcesLanguage'
import type { ResourceLanguage } from '~helpers/databaseTypes'
import {
  ACTIVE_LANGUAGES,
  getDefaultBibleVersion,
  getResourceLanguageForAppLanguage,
  LANGUAGE_NAMES,
  type ActiveLanguage,
} from '~helpers/languageUtils'
import LanguageFlag from '~features/bible/LanguageFlag'
import { getVersionLanguageLabel } from '~features/bible/versionPreferences'

const LANGUAGE_FLAG_SIZE = 28
// Each resource shows in its universe colours, as in the More screen.
type ResourceConfig = {
  id: keyof ResourcesLanguageState
  labelKey: string
  descriptionKey: string
  universe: Extract<Universe, 'strong' | 'dictionary' | 'nave' | 'timeline'>
}

const RESOURCES_CONFIG: ResourceConfig[] = [
  {
    id: 'STRONG',
    labelKey: 'Lexique Strong',
    descriptionKey: 'resourceLanguage.strongDesc',
    universe: 'strong',
  },
  {
    id: 'DICTIONNAIRE',
    labelKey: 'Dictionnaire',
    descriptionKey: 'resourceLanguage.dictDesc',
    universe: 'dictionary',
  },
  {
    id: 'NAVE',
    labelKey: 'Bible Thématique Nave',
    descriptionKey: 'resourceLanguage.naveDesc',
    universe: 'nave',
  },
  {
    id: 'TIMELINE',
    labelKey: 'tabs.timeline',
    descriptionKey: 'resourceLanguage.timelineDesc',
    universe: 'timeline',
  },
]

const ResourceUniverseIcon = ({ universe }: { universe: ResourceConfig['universe'] }) => {
  const theme = useTheme()
  switch (universe) {
    case 'strong':
      return <LexiqueIcon size={18} />
    case 'dictionary':
      return <DictionnaryIcon size={18} />
    case 'nave':
      return <NaveIcon size={18} />
    case 'timeline':
      return (
        <FeatherIcon
          name="clock"
          size={18}
          color={resolveUniverseColors(theme.colors, 'timeline').foreground}
        />
      )
  }
}

// The row's text starts after its padding, the icon tile and the gap.
const RESOURCE_TEXT_INSET = 14 + ICON_TILE_SIZE + 12

// FR/EN toggle of a resource (resources exist in these two languages), with CSS transitions
interface SegmentedLanguageToggleProps {
  value: ResourceLanguage
  onChange: (lang: ResourceLanguage) => void
}

const SegmentedLanguageToggle = ({ value, onChange }: SegmentedLanguageToggleProps) => {
  const theme = useTheme()

  const containerWidth = 100
  const height = 36
  const indicatorWidth = containerWidth / 2 - 4
  const indicatorStyle: AnimatedStyle<ViewStyle> = {
    position: 'absolute',
    top: 3,
    left: value === 'fr' ? 3 : containerWidth / 2 + 1,
    width: indicatorWidth,
    height: height - 6,
    backgroundColor: theme.colors.primary,
    borderRadius: radii.pill,
    transitionProperty: 'left',
    transitionDuration: 250,
    transitionTimingFunction: 'ease-out',
  }
  const frenchTextStyle: AnimatedStyle<TextStyle> = {
    fontSize: 13,
    fontWeight: '600',
    color: value === 'fr' ? '#FFFFFF' : theme.colors.grey,
    transitionProperty: 'color',
    transitionDuration: 200,
  }
  const englishTextStyle: AnimatedStyle<TextStyle> = {
    fontSize: 13,
    fontWeight: '600',
    color: value === 'en' ? '#FFFFFF' : theme.colors.grey,
    transitionProperty: 'color',
    transitionDuration: 200,
  }

  // The track sits on a card: the canvas is the recessed level in every theme.
  return (
    <Box
      className="overflow-hidden border-continuous rounded-full bg-canvas flex-row p-[3px] relative"
      style={{ width: containerWidth, height: height }}
    >
      {/* Animated sliding indicator */}
      <Animated.View style={indicatorStyle} />

      {/* FR Button */}
      <Pressable
        accessibilityLabel="Français"
        accessibilityRole="radio"
        accessibilityState={{ checked: value === 'fr' }}
        onPress={() => onChange('fr')}
        style={{ flex: 1, justifyContent: 'center', alignItems: 'center', zIndex: 1 }}
      >
        <Animated.Text style={frenchTextStyle}>FR</Animated.Text>
      </Pressable>

      {/* EN Button */}
      <Pressable
        accessibilityLabel="English"
        accessibilityRole="radio"
        accessibilityState={{ checked: value === 'en' }}
        onPress={() => onChange('en')}
        style={{ flex: 1, justifyContent: 'center', alignItems: 'center', zIndex: 1 }}
      >
        <Animated.Text style={englishTextStyle}>EN</Animated.Text>
      </Pressable>
    </Box>
  )
}

// The interface languages, each named in its own language, the current one ticked.
interface AppLanguageSectionProps {
  currentLang: string
  onLanguageChange: (lang: ActiveLanguage) => void
}

const AppLanguageSection = ({ currentLang, onLanguageChange }: AppLanguageSectionProps) => {
  const { t } = useTranslation()

  return (
    <ListSection
      title={t('language.appLanguage')}
      footer={t('language.appLanguageDesc')}
      separatorInset={14 + LANGUAGE_FLAG_SIZE + 12}
    >
      {ACTIVE_LANGUAGES.map(language => {
        const selected = language === currentLang
        const translatedName = getVersionLanguageLabel(t, language, currentLang)
        return (
          <ListRow
            key={language}
            label={LANGUAGE_NAMES[language]}
            description={
              translatedName.toLocaleLowerCase() === LANGUAGE_NAMES[language].toLocaleLowerCase()
                ? undefined
                : translatedName
            }
            icon={<LanguageFlag language={language} size={LANGUAGE_FLAG_SIZE} />}
            iconBg="transparent"
            iconSize={LANGUAGE_FLAG_SIZE}
            labelClassName={selected ? 'font-bold' : undefined}
            trailing={selected ? <FeatherIcon name="check" size={20} color="primary" /> : undefined}
            hasChevron={false}
            accessibilityState={{ checked: selected }}
            onPress={() => onLanguageChange(language)}
          />
        )
      })}
    </ListSection>
  )
}

// Resource Row Component
interface ResourceRowProps {
  resource: ResourceConfig
  label: string
  description: string
  currentLang: ResourceLanguage
  onLanguageChange: (lang: ResourceLanguage) => void
}

const ResourceRow = ({
  resource,
  label,
  description,
  currentLang,
  onLanguageChange,
}: ResourceRowProps) => {
  const { t } = useTranslation()
  const theme = useTheme()

  return (
    <HStack className="px-[14px] py-[10px] items-center gap-[12px]">
      <IconTile bg={resolveUniverseColors(theme.colors, resource.universe).background}>
        <ResourceUniverseIcon universe={resource.universe} />
      </IconTile>

      <VStack className="flex-[1]">
        <Text className="text-[15px]" numberOfLines={2}>
          {t(label)}
        </Text>
        <Text className="text-[13px] text-grey mt-[2px]" numberOfLines={2}>
          {t(description)}
        </Text>
      </VStack>

      {/* Compact toggle */}
      <SegmentedLanguageToggle value={currentLang} onChange={onLanguageChange} />
    </HStack>
  )
}

// The children's stories exist in every language of the interface: a menu instead of the toggle.
const KidsRow = () => {
  const { t, i18n } = useTranslation()
  const [language, setLanguage] = useKidsLanguage()

  return (
    <HStack className="px-[14px] py-[10px] items-center gap-[12px]">
      <IconTile bg={KIDS.cream}>
        <KidsIcon name="book" size={18} color={KIDS.rust} />
      </IconTile>

      <VStack className="flex-[1]">
        <Text className="text-[15px]" numberOfLines={2}>
          Bible Strong Kids
        </Text>
        <Text className="text-[13px] text-grey mt-[2px]" numberOfLines={2}>
          {t('resourceLanguage.kidsDesc')}
        </Text>
      </VStack>

      <DropdownMenu
        title={t('kids.language.title')}
        currentValue={language}
        setValue={setLanguage}
        choices={ACTIVE_LANGUAGES.map(value => ({
          value,
          label: getVersionLanguageLabel(t, value, i18n.language),
        }))}
        customRender={
          <HStack className="h-[36px] px-[12px] items-center gap-[8px] rounded-full bg-canvas">
            <LanguageFlag language={language} size={20} />
            <Text className="text-[13px] font-semibold">{language.toUpperCase()}</Text>
            <FeatherIcon name="chevron-down" size={16} color="grey" />
          </HStack>
        }
      />
    </HStack>
  )
}

const ResourceLanguageScreen = () => {
  const { t, i18n } = useTranslation()
  const dispatch = useDispatch()
  const bottomInset = usePageBottomInset()
  const endRoom = usePageEndRoom(40)

  const [resourcesLanguages, setResourcesLanguages] = useAtom(resourcesLanguageAtom)
  const currentAppLang = i18n.language

  const handleLanguageChange = (
    resourceId: keyof ResourcesLanguageState,
    lang: ResourceLanguage
  ) => {
    setResourcesLanguages(prev => ({ ...prev, [resourceId]: lang }))
  }

  const applyAppLanguageChange = (lang: ActiveLanguage) => {
    const defaultVersion = getDefaultBibleVersion(lang)

    i18n.changeLanguage(lang)
    // Resources exist in French and English: other interface languages read them in English.
    resetAllResourcesLanguage(getResourceLanguageForAppLanguage(lang))

    dispatch(setDefaultBibleVersion(defaultVersion))
    // The Strong default follows the language too, or English readers keep French concordances.
    dispatch(setDefaultStrongBibleVersion(getLanguageDefaultStrongBibleVersionId(defaultVersion)))
    dispatch(resetCompareVersion())
  }

  const handleAppLanguageChange = (lang: ActiveLanguage) => {
    if (lang === currentAppLang) return
    applyAppLanguageChange(lang)
  }

  return (
    <Container className="bg-canvas">
      <Header hasBackButton title={t('Changer la langue')} />
      <ScrollView
        backgroundColor="canvas"
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: endRoom + bottomInset }}
      >
        {/* Hero App Language Section */}
        <AppLanguageSection
          currentLang={currentAppLang}
          onLanguageChange={handleAppLanguageChange}
        />

        {/* Not ListRows: a pressable row would swallow the radios of its toggle. */}
        <Box className="mx-[20px] mb-[22px]">
          <ListSectionTitle>{t('resourceLanguage.perResource')}</ListSectionTitle>
          <Card>
            {RESOURCES_CONFIG.map((resource, index) => (
              <Fragment key={resource.id}>
                {index > 0 && <ListSeparator inset={RESOURCE_TEXT_INSET} />}
                <ResourceRow
                  resource={resource}
                  label={resource.labelKey}
                  description={resource.descriptionKey}
                  currentLang={resourcesLanguages[resource.id]}
                  onLanguageChange={lang => handleLanguageChange(resource.id, lang)}
                />
              </Fragment>
            ))}
            <ListSeparator inset={RESOURCE_TEXT_INSET} />
            <KidsRow />
          </Card>
          <Text className="text-[13px] text-grey mt-[8px] mx-[4px]">
            {t('resourceLanguage.availability')} {t('resourceLanguage.description')}
          </Text>
        </Box>

        {/* Footer note */}
        <Box className="px-[24px]">
          <Text className="text-[13px] text-grey">{t('resourceLanguage.note')}</Text>
        </Box>
      </ScrollView>
    </Container>
  )
}

export default ResourceLanguageScreen
