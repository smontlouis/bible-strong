import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import { DayTile, DayTileDot, DayTileText } from './DayTile'
import { FlowText } from './FlowText'
import { formatPlanDate } from './PlanScreen/PlanDayStrip'

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]

/** The days of the week in reading order: Monday first in French, Sunday first in English. */
export const weekOrder = (language: string) =>
  language.startsWith('en') ? ALL_DAYS : [1, 2, 3, 4, 5, 6, 0]

/** A day of the week by name, 0 Sunday to 6 Saturday: 4 January 2026 is a Sunday. */
const weekdayName = (day: number, language: string, weekday: 'long' | 'narrow') =>
  formatPlanDate(`2026-01-${String(4 + day).padStart(2, '0')}`, language, { weekday })

/**
 * The days a plan is read on, as seven tiles in a card: a chosen day is filled with the primary
 * colour and marked with a dot, the others stay grey. Under them, how many days that makes.
 */
export const WeekdayPicker = ({
  value,
  onChange,
}: {
  /** The chosen days, 0 Sunday to 6 Saturday. */
  value: readonly number[]
  onChange: (days: number[]) => void
}) => {
  const { t, i18n } = useTranslation()
  const count = value.length
  const toggle = (day: number) =>
    onChange(
      value.includes(day)
        ? value.filter(item => item !== day)
        : [...value, day].sort((a, b) => a - b)
    )
  return (
    <Box className="gap-[14px] rounded-[22px] border-continuous bg-surface px-[14px] pt-[18px] pb-[16px]">
      <Box className="flex-row gap-[6px]">
        {weekOrder(i18n.language).map(day => {
          const selected = value.includes(day)
          return (
            <Link
              key={day}
              onPress={() => toggle(day)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={weekdayName(day, i18n.language, 'long')}
              className="flex-1"
            >
              <DayTile selected={selected}>
                <DayTileText selected={selected}>
                  {weekdayName(day, i18n.language, 'narrow')}
                </DayTileText>
                <DayTileDot selected={selected} />
              </DayTile>
            </Link>
          )
        })}
      </Box>
      {count ? (
        <FlowText
          text={t('readingPlans.weekdaysCount', { count })}
          size={15}
          bold
          className="justify-center"
        />
      ) : (
        <Text className="text-quart font-semibold text-[15px] text-center">
          {t('readingPlans.noWeekdays')}
        </Text>
      )}
    </Box>
  )
}
