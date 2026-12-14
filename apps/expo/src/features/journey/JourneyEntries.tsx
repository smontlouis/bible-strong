import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'

import Box from '~common/ui/Box'
import ListSection, { ListRow } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import JourneyHome from './JourneyHome'
import { LampIcon } from './JourneyIcons'
import { journeyTabPath, type JourneyTab } from './journeyRoutes'
import { useJourney, useJourneyPrototypeEnabled } from './useJourney'

const useOpenJourney = () => {
  const router = useRouter()
  return (tab?: JourneyTab) => router.push(journeyTabPath(tab) as never)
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
 * « Mon parcours » on the home, in place of the album's tile: its card cut in four, each quarter
 * opening its page. The journey has no home of its own.
 */
export const HomeJourneyTile = () => {
  const { journey } = useJourney()
  return (
    <Box className="px-[20px]">
      <JourneyHome journey={journey} />
    </Box>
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
