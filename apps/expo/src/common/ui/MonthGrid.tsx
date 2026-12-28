import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Box from './Box'
import { twMerge } from './classNames'
import { FeatherIcon } from './Icon'
import Text from './Text'

const pad = (value: number) => String(value).padStart(2, '0')

/** Another month (`2026-12`), `delta` months away. */
export const shiftMonth = (month: string, delta: number) => {
  const [year, index] = month.split('-').map(Number)
  const next = new Date(Date.UTC(year, index - 1 + delta, 1))
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}`
}

const format = (date: string, language: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T12:00:00`).toLocaleDateString(language, options)

/** The days a month's grid shows, in whole weeks: those of its neighbours complete them. */
export const getMonthDays = (month: string, sundayFirst: boolean): string[] => {
  const [year, index] = month.split('-').map(Number)
  const length = new Date(Date.UTC(year, index, 0)).getUTCDate()
  const offset = (new Date(Date.UTC(year, index - 1, 1)).getUTCDay() + (sundayFirst ? 0 : 6)) % 7
  return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, cell) =>
    new Date(Date.UTC(year, index - 1, cell - offset + 1)).toISOString().slice(0, 10)
  )
}

/**
 * A month as a grid of days under its name, the other months an arrow away. Each day is drawn by
 * its owner; `inMonth` is false for the days of the neighbouring months.
 */
const MonthGrid = ({
  month,
  first,
  last,
  onMonthChange,
  renderDay,
  rowGap = 0,
  weekday = 'narrow',
  titleClassName,
}: {
  month: string
  first: string
  last: string
  onMonthChange: (month: string) => void
  renderDay: (date: string, inMonth: boolean) => ReactNode
  rowGap?: number
  weekday?: 'narrow' | 'short'
  titleClassName?: string
}) => {
  const { t, i18n } = useTranslation()
  const sundayFirst = i18n.language.startsWith('en')
  // Any week does for the weekday names: 2 March 2026 is a Monday.
  const weekdays = Array.from({ length: 7 }, (_, column) =>
    format(`2026-03-${pad(2 + column - (sundayFirst ? 1 : 0))}`, i18n.language, { weekday })
  )
  const title = format(`${month}-01`, i18n.language, { month: 'long', year: 'numeric' })
  const arrows = [
    {
      delta: -1,
      icon: 'chevron-left',
      label: t('dailyReading.previousMonth'),
      off: month <= first,
    },
    { delta: 1, icon: 'chevron-right', label: t('dailyReading.nextMonth'), off: month >= last },
  ] as const
  return (
    <Box className="gap-[12px]">
      <Box className="flex-row items-center justify-between">
        <Text
          accessibilityRole="header"
          className={twMerge('text-default font-bold text-[15px]', titleClassName)}
        >
          {title.charAt(0).toUpperCase() + title.slice(1)}
        </Text>
        <Box className="flex-row">
          {arrows.map(({ delta, icon, label, off }) => (
            <Link
              key={icon}
              size={36}
              accessibilityLabel={label}
              disabled={off}
              onPress={() => onMonthChange(shiftMonth(month, delta))}
            >
              <FeatherIcon name={icon} size={20} color={off ? 'grey' : 'primary'} />
            </Link>
          ))}
        </Box>
      </Box>
      <Box className="flex-row">
        {weekdays.map((name, column) => (
          <Text
            key={column}
            className="text-grey text-[11px] leading-[16px] text-center"
            style={{ width: '14.28%' }}
            numberOfLines={1}
          >
            {name}
          </Text>
        ))}
      </Box>
      <Box className="flex-row flex-wrap" style={{ rowGap }}>
        {getMonthDays(month, sundayFirst).map(date => (
          <Box key={date} className="items-center" style={{ width: '14.28%' }}>
            {renderDay(date, date.startsWith(month))}
          </Box>
        ))}
      </Box>
    </Box>
  )
}

export default MonthGrid
