import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'

import Box from '~common/ui/Box'
import ListSection, { ListRow } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { isDarkTheme } from '~themes/bibleBookColors'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import JourneyHome from './JourneyHome'
import { LampIcon } from './JourneyIcons'
import LampSprite from './LampSprite'
import { journeyTabPath, type JourneyTab } from './journeyRoutes'
import { useJourney, useJourneyPrototypeEnabled } from './useJourney'

const useOpenJourney = () => {
  const router = useRouter()
  return (tab?: JourneyTab) => router.push(journeyTabPath(tab) as never)
}

/**
 * The lamp in the home header: the painted lamp of « Série » in its round, with its days and, on
 * a dark theme, its glow. It opens the series. Nothing else is said: no badge, no reminder.
 */
export const HomeJourneyLamp = ({ size = 44 }: { size?: number }) =>
  useJourneyPrototypeEnabled() ? <Lamp size={size} /> : null

const Lamp = ({ size }: { size: number }) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const openJourney = useOpenJourney()
  const { journey } = useJourney()
  const { status, current } = journey.streak
  const picture = size - 8
  const rim = colorWithOpacity(theme.colors.default, 0.12) ?? theme.colors.border
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(`journey.lamp.${status}`, { count: current })}
      onPress={() => openJourney('streak')}
      style={({ pressed }) => ({
        height: size,
        minWidth: size,
        paddingLeft: current > 0 ? 4 : 0,
        paddingRight: current > 0 ? 10 : 0,
        borderRadius: size / 2,
        borderCurve: 'continuous',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: colorWithOpacity(theme.colors.default, 0.06),
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <LampSprite
        status={status}
        size={picture}
        rim={rim}
        glow={isDarkTheme(theme)}
        dim={journey.streak.catchUp.length > 0}
      />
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
