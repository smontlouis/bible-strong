import type { TFunction } from 'i18next'
import { useState } from 'react'
import { ScrollView } from 'react-native'
import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { twMerge } from '~common/ui/classNames'
import Text from '~common/ui/Text'
import { DayTile, DayTileText } from '../DayTile'
import { getPlanDayDate } from '../readingCalendar'
import { getPlanDayState, type PlanDayState } from '../planSchedule'

const CELL = 52
const GAP = 8

export const formatPlanDate = (
  date: string,
  language: string,
  options: Intl.DateTimeFormatOptions
): string => new Date(`${date}T12:00:00`).toLocaleDateString(language, options)

/** What a day's state adds to its name for a screen reader; nothing for a day to come. */
export const getDayStateLabels = (t: TFunction): Record<PlanDayState, string> => ({
  read: t('readingPlans.dayCompleted'),
  missed: t('readingPlans.legendMissed'),
  today: t('dailyReading.today'),
  upcoming: '',
})

/** The circle of a day: filled once read, an empty ring when missed, a coloured ring today. */
export const DayCircle = ({
  state,
  selected,
  label,
  size = 40,
}: {
  state: PlanDayState
  selected: boolean
  label: string
  size?: number
}) => {
  const look = selected
    ? 'bg-primary'
    : {
        read: 'bg-success',
        missed: 'border-[1.5px] border-grey',
        today: 'border-[2px] border-primary',
        upcoming: 'bg-canvas',
      }[state]
  return (
    <Box
      className={`rounded-full items-center justify-center ${look}`}
      style={{ width: size, height: size }}
    >
      {state === 'read' ? (
        <FeatherIcon name="check" size={size / 2} color="white" />
      ) : (
        <Text
          className={`font-bold ${selected ? 'text-white' : state === 'missed' ? 'text-grey' : 'text-default'}`}
          style={{ fontSize: size > 34 ? 15 : 13, fontVariant: ['tabular-nums'] }}
        >
          {label}
        </Text>
      )}
    </Box>
  )
}

/**
 * The days around the one shown, as the tiles of the reading days: the weekday in each when the
 * plan has a calendar, the day's number, and its state (green once read, a ring when missed,
 * a primary ring today).
 */
const PlanDayStrip = ({
  done,
  today,
  selectedDay,
  startDate,
  weekdays,
  width,
  onSelect,
}: {
  done: boolean[]
  today?: number
  selectedDay: number
  startDate?: string
  /** The weekdays a plan is read on, when not every day. */
  weekdays?: readonly number[]
  width: number
  onSelect: (day: number) => void
}) => {
  const { t, i18n } = useTranslation()
  const total = done.length
  // The strip measures itself: the width it is given is only a first guess.
  const [measured, setMeasured] = useState(0)
  const room = measured || width
  const visible = Math.max(3, Math.min(7, Math.floor((room + GAP) / (CELL + GAP))))
  const start = Math.max(0, Math.min(selectedDay - 1 - Math.floor(visible / 2), total - visible))
  const days = Array.from({ length: Math.min(visible, total) }, (_, index) => start + index + 1)
  const states = getDayStateLabels(t)
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1 }}
      onLayout={event => setMeasured(event.nativeEvent.layout.width)}
    >
      <Box className="flex-1 flex-row justify-between" style={{ gap: GAP }}>
        {days.map(day => {
          const state = getPlanDayState(done, day, today)
          const selected = day === selectedDay
          const date = startDate ? getPlanDayDate(startDate, day, weekdays) : undefined
          return (
            <Link
              key={day}
              accessibilityRole="button"
              accessibilityLabel={[
                t('readingPlans.day', { day }),
                date &&
                  formatPlanDate(date, i18n.language, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  }),
                states[state],
              ]
                .filter(Boolean)
                .join(', ')}
              accessibilityState={{ selected }}
              onPress={() => onSelect(day)}
            >
              <DayTile
                selected={selected}
                style={{ width: CELL }}
                className={twMerge(
                  'gap-[3px]',
                  {
                    read: 'bg-success',
                    missed: 'border-[1.5px] border-grey',
                    today: 'border-2 border-primary',
                    upcoming: '',
                  }[state]
                )}
              >
                {date && (
                  <Text
                    className={twMerge(
                      'text-[11px] text-grey',
                      day === today && 'text-link font-bold',
                      (selected || state === 'read') && 'text-white'
                    )}
                  >
                    {formatPlanDate(date, i18n.language, { weekday: 'short' })}
                  </Text>
                )}
                {state === 'read' && !selected ? (
                  <FeatherIcon name="check" size={18} color="white" />
                ) : (
                  <DayTileText
                    selected={selected}
                    className={state === 'missed' ? 'text-grey' : 'text-default'}
                  >
                    {day}
                  </DayTileText>
                )}
              </DayTile>
            </Link>
          )
        })}
      </Box>
    </ScrollView>
  )
}

export default PlanDayStrip
