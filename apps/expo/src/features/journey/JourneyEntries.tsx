import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'
import { useSelector } from 'react-redux'

import Box, { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import ListSection, { ListRow } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { getEntityCardView, type CardLanguage } from '~features/entity-cards/cardCatalog'
import { getFanCards } from '~features/entity-cards/cardCollection'
import { CardFan } from '~features/entity-cards/CardFan'
import { useCardCatalog } from '~features/lexique/entityCardManifest'
import { useEntityPortraitCatalog } from '~features/lexique/entityPortraitManifest'
import type { RootState } from '~redux/modules/reducer'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import { LampIcon } from './JourneyIcons'
import type { JourneyTab } from './JourneyScreen'
import { useJourney, useJourneyPrototypeEnabled } from './useJourney'

const useOpenJourney = () => {
  const router = useRouter()
  return (tab?: JourneyTab) =>
    router.push({ pathname: '/journey', params: tab ? { tab } : {} } as never)
}

/**
 * The lamp in the home header: lit once today is done, waiting in outline, grey once out, with
 * its days. It opens the series. Nothing else is said: no badge, no reminder.
 */
export const HomeJourneyLamp = ({ size = 44 }: { size?: number }) =>
  useJourneyPrototypeEnabled() ? <Lamp size={size} /> : null

const Lamp = ({ size }: { size: number }) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const openJourney = useOpenJourney()
  const { journey } = useJourney()
  const { status, current } = journey.streak
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(`journey.lamp.${status}`, { count: current })}
      onPress={() => openJourney('streak')}
      style={({ pressed }) => ({
        height: size,
        minWidth: size,
        paddingHorizontal: current > 0 ? 10 : 0,
        borderRadius: size / 2,
        borderCurve: 'continuous',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        backgroundColor: colorWithOpacity(theme.colors.default, 0.06),
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <LampIcon status={status} size={22} />
      {current > 0 && (
        <Text
          className={`text-[15px] font-semibold ${status === 'lit' ? 'text-link' : 'text-grey'}`}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {current}
        </Text>
      )}
    </Pressable>
  )
}

const chaptersRead = (journey: ReturnType<typeof useJourney>['journey']) =>
  Object.keys(journey.chapters).length

/**
 * The home tile of « Mon parcours », in place of the album's: chapters read, the lamp's days,
 * and the last cards collected, since the album became one of its tabs.
 */
export const HomeJourneyTile = () => {
  const { t, i18n } = useTranslation()
  const openJourney = useOpenJourney()
  const { journey } = useJourney()
  const language: CardLanguage = i18n.language.startsWith('fr') ? 'fr' : 'en'
  const catalog = useCardCatalog()
  const portraits = useEntityPortraitCatalog()
  const collected = useSelector((state: RootState) => state.cards.collected)
  const latest =
    catalog && portraits
      ? getFanCards(catalog, collected).flatMap(card => {
          const view = getEntityCardView(card, catalog, portraits, language, {
            portrait: 'w256',
            backdrop: 'w384',
          })
          return view ? [view] : []
        })
      : []

  return (
    <VStack className="px-[20px] mt-[12px]">
      <Card>
        <Pressable
          accessibilityRole="button"
          onPress={() => openJourney()}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <HStack className="items-center gap-[14px] px-[16px] py-[14px]">
            <Box className="w-[44px] h-[44px] rounded-full items-center justify-center bg-light-primary">
              <LampIcon status={journey.streak.status} size={26} />
            </Box>
            <VStack className="flex-1 min-w-0 gap-[2px]">
              <Text className="text-[16px] font-semibold text-default">{t('journey.title')}</Text>
              <Text className="text-[13px] text-grey" numberOfLines={2}>
                {t('journey.summary', {
                  chapters: t('journey.chaptersCount', { count: chaptersRead(journey) }),
                  days: journey.streak.current,
                })}
              </Text>
            </VStack>
            {latest.length > 0 && <CardFan cards={latest} cardWidth={26} />}
            <FeatherIcon name="chevron-right" size={18} color="grey" />
          </HStack>
        </Pressable>
      </Card>
    </VStack>
  )
}

/** The profile's way into « Mon parcours », with one line of summary. */
export const ProfileJourneyRow = () => (useJourneyPrototypeEnabled() ? <ProfileRow /> : null)

const ProfileRow = () => {
  const { t } = useTranslation()
  const openJourney = useOpenJourney()
  const { journey } = useJourney()
  const month = journey.today.slice(0, 7)
  const stepsThisMonth = journey.families
    .flatMap(family => family.reached)
    .filter(tier => tier.date.startsWith(month)).length
  return (
    <ListSection>
      <ListRow
        onPress={() => openJourney()}
        icon={<LampIcon status={journey.streak.status} size={20} />}
        iconTint="primary"
        label={t('journey.title')}
        description={t('journey.profileSummary', {
          chapters: t('journey.chaptersCount', { count: chaptersRead(journey) }),
          count: stepsThisMonth,
        })}
      />
    </ListSection>
  )
}
