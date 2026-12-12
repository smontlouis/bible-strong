import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import Box, { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { radii } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'

import { LampIcon, OilVialIcon } from './JourneyIcons'
import { formatJourneyDate } from './journeyFormat'
import type { Journey } from './journey'
import { addDays, STREAK_RULES, type DayState } from './streak'

const YEAR_GAP = 2
const MONTH_LABEL = 30

/**
 * « Série »: the lamp and its days in a row, the last seven days, the oil reserves, and the year
 * where every day with the Word is marked. A lamp that went out is grey, never red, and the
 * record and the days of the year stay.
 */
const StreakTab = ({ journey }: { journey: Journey }) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const { streak, today, days } = journey
  const { primary, default: ink, reverse } = theme.colors
  const year = today.slice(0, 4)
  // The year fits its card: 31 squares a row, as large as the width allows, 8 points at most.
  const [yearWidth, setYearWidth] = useState(0)
  const yearCell = yearWidth
    ? Math.min(8, Math.floor((yearWidth - MONTH_LABEL - 6 - 30 * YEAR_GAP) / 31))
    : 0

  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6))
  const dayLook = (state: DayState | undefined) => {
    switch (state) {
      case 'read':
      case 'caught':
        return { backgroundColor: primary, color: reverse, borderColor: primary }
      case 'reserve':
        return {
          backgroundColor: colorWithOpacity(primary, 0.18),
          color: ink,
          borderColor: primary,
          borderStyle: 'dashed' as const,
        }
      case 'today':
        return { backgroundColor: 'transparent', color: ink, borderColor: primary, borderWidth: 2 }
      case 'pending':
        return {
          backgroundColor: 'transparent',
          color: ink,
          borderColor: colorWithOpacity(primary, 0.6),
          borderStyle: 'dashed' as const,
        }
      default:
        return {
          backgroundColor: 'transparent',
          color: theme.colors.grey,
          borderColor: colorWithOpacity(ink, 0.12),
        }
    }
  }

  const catchUp = streak.catchUp
  const message =
    streak.status === 'lit'
      ? t('journey.streak.lit')
      : streak.status === 'out'
        ? t('journey.streak.out')
        : catchUp.length
          ? t('journey.streak.catchUp', {
              count: catchUp.length + 1,
              until: formatJourneyDate(catchUp[0].until, i18n.language, {
                year: false,
                weekday: true,
              }),
            })
          : t('journey.streak.waiting')

  const months = Array.from({ length: 12 }, (_, month) => {
    const length = new Date(Number(year), month + 1, 0).getDate()
    const cells = Array.from({ length }, (_, index) => {
      const date = `${year}-${`${month + 1}`.padStart(2, '0')}-${`${index + 1}`.padStart(2, '0')}`
      const day = days[date]
      const state = streak.states[date]
      const color =
        date > today
          ? colorWithOpacity(ink, 0.03)
          : day && (day.kinds.length || day.chapters)
            ? primary
            : state === 'caught' || state === 'reserve'
              ? colorWithOpacity(primary, 0.35)
              : colorWithOpacity(ink, 0.08)
      return { date, color }
    })
    const label = new Date(Number(year), month, 1).toLocaleDateString(i18n.language, {
      month: 'short',
    })
    return { label, cells }
  })

  return (
    <VStack className="gap-[16px]">
      <Card className="p-[20px] gap-[16px]">
        <HStack className="items-center gap-[16px]">
          <Box className="w-[64px] h-[64px] rounded-full items-center justify-center bg-light-primary">
            <LampIcon status={streak.status} size={34} />
          </Box>
          <VStack className="gap-[2px]">
            <Text className="text-[34px] leading-[40px] font-bold">
              {streak.status === 'out'
                ? t('journey.streak.outTitle')
                : t('journey.streak.days', { count: streak.current })}
            </Text>
            <Text className="text-[14px] text-grey">
              {t('journey.streak.record', { count: streak.record })}
            </Text>
          </VStack>
        </HStack>
        <HStack className="justify-between">
          {week.map(date => {
            const state = streak.states[date]
            const look = dayLook(state)
            const [y, m, d] = date.split('-').map(Number)
            return (
              <VStack key={date} className="items-center gap-[6px]">
                <Text className={`text-[12px] ${date === today ? 'text-link' : 'text-grey'}`}>
                  {new Date(y, m - 1, d).toLocaleDateString(i18n.language, { weekday: 'short' })}
                </Text>
                <Box
                  accessibilityLabel={`${formatJourneyDate(date, i18n.language)}, ${t(`journey.streak.state.${state ?? 'none'}`)}`}
                  className="w-[38px] h-[38px] rounded-full items-center justify-center"
                  style={{
                    backgroundColor: look.backgroundColor,
                    borderColor: look.borderColor,
                    borderWidth: look.borderWidth ?? 1,
                    borderStyle: look.borderStyle ?? 'solid',
                  }}
                >
                  <Text className="text-[14px] font-semibold" style={{ color: look.color }}>
                    {d}
                  </Text>
                </Box>
                <Text className="text-[10px] h-[12px] text-grey">
                  {state === 'caught' || state === 'reserve' || state === 'pending'
                    ? t(`journey.streak.tag.${state}`)
                    : ''}
                </Text>
              </VStack>
            )
          })}
        </HStack>
        <Text className="text-[13px] leading-[18px] text-grey">{message}</Text>
      </Card>

      <Card className="p-[16px]">
        <HStack className="items-center gap-[14px]">
          <HStack className="gap-[6px]">
            {Array.from({ length: STREAK_RULES.maxReserves }, (_, index) => (
              <OilVialIcon key={index} full={index < streak.reserves} />
            ))}
          </HStack>
          <VStack className="flex-1 min-w-0 gap-[2px]">
            <Text className="text-[15px] font-semibold">
              {t('journey.streak.reserves', { count: streak.reserves })}
            </Text>
            <Text className="text-[12px] leading-[16px] text-grey">
              {streak.nextReserveIn === null
                ? t('journey.streak.reservesFull')
                : t('journey.streak.nextReserve', { count: streak.nextReserveIn })}
            </Text>
          </VStack>
        </HStack>
      </Card>

      <VStack className="gap-[10px] mt-[8px]">
        <HStack className="items-baseline gap-[10px] px-[4px]">
          <Text className="text-[28px] font-bold">{streak.daysByYear[year] ?? 0}</Text>
          <Text className="text-[15px] text-grey">{t('journey.streak.yearDays', { year })}</Text>
        </HStack>
        <Card
          className="p-[14px] gap-[3px]"
          onLayout={event => setYearWidth(event.nativeEvent.layout.width - 28)}
        >
          {!!yearCell &&
            months.map(month => (
              <HStack key={month.label} className="items-center gap-[6px]">
                <Text className="text-[10px] text-grey" style={{ width: MONTH_LABEL }}>
                  {month.label}
                </Text>
                <HStack style={{ gap: YEAR_GAP }}>
                  {month.cells.map(cell => (
                    <Box
                      key={cell.date}
                      style={{
                        width: yearCell,
                        height: yearCell,
                        borderRadius: radii.mark / 2,
                        backgroundColor: cell.color,
                      }}
                    />
                  ))}
                </HStack>
              </HStack>
            ))}
        </Card>
      </VStack>

      <Card className="p-[16px] gap-[8px]">
        <Text className="text-[14px] font-semibold">{t('journey.streak.howTitle')}</Text>
        <Text className="text-[13px] leading-[18px] text-grey">{t('journey.streak.how')}</Text>
      </Card>
    </VStack>
  )
}

export default StreakTab
