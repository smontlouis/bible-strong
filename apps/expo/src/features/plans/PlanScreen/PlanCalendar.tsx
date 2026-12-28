import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import MonthGrid from '~common/ui/MonthGrid'
import Text from '~common/ui/Text'
import { getPlanDayDate, getScheduledPlanDay, isPlanReadingDay } from '../readingCalendar'
import { getPlanDayState } from '../planSchedule'
import { DayCircle, formatPlanDate, getDayStateLabels } from './PlanDayStrip'

const monthOf = (date: string) => date.slice(0, 7)

const LegendItem = ({ look, label }: { look: string; label: string }) => (
  <Box className="flex-row items-center gap-[6px]">
    <Box className={`w-[10px] h-[10px] rounded-full ${look}`} />
    <Text className="text-grey text-[12px]">{label}</Text>
  </Box>
)

/**
 * A month of the plan's calendar, each day in its state; another month is a tap away. Touching
 * a day of the plan shows it.
 */
const PlanCalendar = ({
  startDate,
  weekdays: readingWeekdays,
  done,
  today,
  selectedDay,
  onSelect,
}: {
  startDate: string
  /** The weekdays a plan is read on, when not every day: the others hold no day. */
  weekdays?: readonly number[]
  done: boolean[]
  today?: number
  selectedDay: number
  onSelect: (day: number) => void
}) => {
  const { t, i18n } = useTranslation()
  const total = done.length
  const first = monthOf(startDate)
  const last = monthOf(getPlanDayDate(startDate, total, readingWeekdays) ?? startDate)
  const [month, setMonth] = useState(() =>
    monthOf(getPlanDayDate(startDate, selectedDay, readingWeekdays) ?? startDate)
  )
  const stateLabels = getDayStateLabels(t)
  return (
    <Box className="gap-[12px]">
      <MonthGrid
        month={month}
        first={first}
        last={last}
        onMonthChange={setMonth}
        rowGap={6}
        renderDay={(date, inMonth) => {
          if (!inMonth) return null
          const scheduled = isPlanReadingDay(date, readingWeekdays)
            ? getScheduledPlanDay(startDate, date, readingWeekdays)
            : undefined
          const day =
            scheduled !== undefined && scheduled >= 1 && scheduled <= total ? scheduled : undefined
          const state = day !== undefined ? getPlanDayState(done, day, today) : 'upcoming'
          return day !== undefined ? (
            <Link
              accessibilityRole="button"
              accessibilityLabel={[
                t('readingPlans.day', { day }),
                formatPlanDate(date, i18n.language, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                }),
                stateLabels[state],
              ]
                .filter(Boolean)
                .join(', ')}
              accessibilityState={{ selected: day === selectedDay }}
              onPress={() => onSelect(day)}
            >
              <DayCircle
                size={32}
                state={state}
                selected={day === selectedDay}
                label={String(Number(date.slice(8)))}
              />
            </Link>
          ) : (
            <Box className="w-[32px] h-[32px] items-center justify-center">
              <Text className="text-grey text-[13px]" style={{ opacity: 0.4 }}>
                {Number(date.slice(8))}
              </Text>
            </Box>
          )
        }}
      />
      <Box className="flex-row flex-wrap gap-[16px]">
        <LegendItem look="bg-success" label={t('readingPlans.legendRead')} />
        <LegendItem look="border-[1.5px] border-grey" label={t('readingPlans.legendMissed')} />
        <LegendItem look="border-[2px] border-primary" label={t('dailyReading.today')} />
      </Box>
    </Box>
  )
}

export default PlanCalendar
