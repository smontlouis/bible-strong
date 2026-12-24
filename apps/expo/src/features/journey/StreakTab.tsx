import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, useWindowDimensions } from 'react-native'

import type { SheetRef } from '~common/sheet'
import Box, { HStack, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import { radii } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { isDarkTheme } from '~themes/bibleBookColors'
import { useTheme } from '~themes/ThemeProvider'

import { isElsewhereDay } from './activity'
import { elsewhereColor } from './journeyColors'
import { OilVialIcon } from './JourneyIcons'
import { formatJourneyDate } from './journeyFormat'
import type { Journey } from './journey'
import { JourneyLegend } from './JourneyLegend'
import LampSprite from './LampSprite'
import StreakHelpSheet from './StreakHelpSheet'
import { addDays, daysBetween, STREAK_RULES, type DayState } from './streak'
import YearGrid, { type YearDayLook } from './YearGrid'
import { layoutYearGrid } from './yearGridLayout'

/**
 * « Série »: the lamp and its days in a row, the oil reserves beside the record, the last seven
 * days, and the year where every day with the Word is marked. A line says what to do today only
 * when there is something to do; the rules live in a sheet behind the (i). A lamp that went out
 * is grey, never red, and the record and the days of the year stay.
 */
export const StreakSummary = ({
  journey,
  lampSize = 88,
  corner,
}: {
  journey: Journey
  lampSize?: number
  /** What sits in the top right corner of the card: the (i) on the page, a chevron on the home. */
  corner?: ReactNode
}) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const { streak, today, days } = journey
  const { primary, default: ink, reverse } = theme.colors
  const rim = colorWithOpacity(ink, 0.12) ?? theme.colors.border

  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6))
  const away = elsewhereColor(theme)
  const dayLook = (state: DayState | undefined, elsewhere: boolean) => {
    // Kept by a reading outside the app: the same circle, pale as its chapters on the map.
    if (elsewhere) return { backgroundColor: away, color: ink, borderColor: away }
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
  // The window is 2 days at most, so the deadline reads as a word: ce soir, demain, après-demain.
  const catchUpDeadline = (until: string) => {
    const left = daysBetween(today, until)
    if (left >= 0 && left <= 2) return t(`journey.streak.until.${left}`)
    return formatJourneyDate(until, i18n.language, { year: false, weekday: true })
  }
  // Only what to do today: a day still to catch up first, even once today is lit; a lit lamp with
  // nothing pending needs no line, the day's filled circle says it.
  // Before today is done, the line counts today's own thing too: one more per day to catch up.
  const message = catchUp.length
    ? t(streak.status === 'lit' ? 'journey.streak.catchUp' : 'journey.streak.catchUpToday', {
        count: catchUp.length,
        total: catchUp.length + 1,
        until: catchUpDeadline(catchUp[0].until),
      })
    : streak.status === 'lit'
      ? null
      : streak.status === 'out'
        ? // A lamp never lit has no record to keep: the reader is asked to light it, not to relight it.
          t(streak.record ? 'journey.streak.out' : 'journey.streak.unlit')
        : t('journey.streak.waiting')

  return (
    <>
      <HStack className="items-center gap-[16px]">
        <LampSprite
          status={streak.status}
          size={lampSize}
          rim={rim}
          // The lamp's glow only shows on a dark theme: on a light one it reads as a stain.
          glow={isDarkTheme(theme)}
          dim={catchUp.length > 0}
        />
        <VStack className="flex-1 min-w-0 gap-[4px] pr-[20px]">
          <Text className="text-[34px] leading-[40px] font-bold">
            {streak.status === 'out'
              ? t('journey.streak.outTitle')
              : t('journey.streak.days', { count: streak.current })}
          </Text>
          <HStack className="items-center gap-[10px]">
            <Text className="text-[14px] text-grey">
              {t('journey.streak.record', { count: streak.record })}
            </Text>
            <HStack
              accessible
              accessibilityLabel={t('journey.streak.reserves', { count: streak.reserves })}
              className="gap-[3px]"
            >
              {Array.from({ length: STREAK_RULES.maxReserves }, (_, index) => (
                <OilVialIcon key={index} full={index < streak.reserves} size={17} />
              ))}
            </HStack>
          </HStack>
        </VStack>
      </HStack>
      {corner}
      <HStack className="justify-between">
        {week.map(date => {
          const state = streak.states[date]
          const elsewhere = isElsewhereDay(days[date])
          const look = dayLook(state, elsewhere)
          const [y, m, d] = date.split('-').map(Number)
          return (
            <VStack key={date} className="items-center gap-[6px]">
              <Text className={`text-[12px] ${date === today ? 'text-link' : 'text-grey'}`}>
                {new Date(y, m - 1, d).toLocaleDateString(i18n.language, { weekday: 'short' })}
              </Text>
              <Box
                accessibilityLabel={`${formatJourneyDate(date, i18n.language)}, ${t(`journey.streak.state.${elsewhere ? 'elsewhere' : (state ?? 'none')}`)}`}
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
      {!!message && <Text className="text-[14px] leading-[19px] text-center">{message}</Text>}
    </>
  )
}

const StreakTab = ({ journey }: { journey: Journey }) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const { streak, today, days } = journey
  const { primary, default: ink } = theme.colors
  const year = today.slice(0, 4)
  const helpRef = useRef<SheetRef>(null)
  // The year fills its card: 31 squares a line, as large as the width allows, the lines touching.
  // Known from the screen at once, so the year draws in the first pass; the layout corrects it.
  const window = useWindowDimensions()
  const [yearWidth, setYearWidth] = useState(Math.min(window.width, 600) - 40 - 28)

  const yearLayout = layoutYearGrid(Number(year), yearWidth)
  const away = elsewhereColor(theme)
  const caughtLook = { color: colorWithOpacity(primary, 0.6), outlined: true }
  const unread = colorWithOpacity(ink, 0.08)
  const yearLooks = yearLayout.months.map(month =>
    month.days.map(({ date }): YearDayLook => {
      const day = days[date]
      const state = streak.states[date]
      if (date > today) return { color: colorWithOpacity(ink, 0.03) }
      if (day && (day.kinds.length || day.chapters))
        return { color: isElsewhereDay(day) ? away : primary }
      // A day without a reading of its own is only outlined, unlike a pale one, read elsewhere.
      if (state === 'caught' || state === 'reserve') return caughtLook
      return { color: unread }
    })
  )
  const monthNames = yearLayout.months.map(({ month }) => {
    const date = new Date(Number(year), month, 1)
    return {
      short: date.toLocaleDateString(i18n.language, { month: 'short' }),
      long: date.toLocaleDateString(i18n.language, { month: 'long' }),
    }
  })
  const monthLabels = yearLayout.months.map((month, index) =>
    t('journey.streak.monthDays', {
      month: monthNames[index].long,
      count: month.days.filter(({ date }) => {
        const day = days[date]
        return date <= today && !!day && !!(day.kinds.length || day.chapters)
      }).length,
    })
  )

  return (
    <VStack className="gap-[16px]">
      <Card className="p-[20px] gap-[16px]">
        <StreakSummary
          journey={journey}
          corner={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('journey.streak.help.title')}
              hitSlop={8}
              onPress={() => helpRef.current?.present()}
              style={({ pressed }) => ({
                position: 'absolute',
                top: 8,
                right: 8,
                width: 36,
                height: 36,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.5 : 1,
              })}
            >
              <FeatherIcon name="info" size={20} color="grey" />
            </Pressable>
          }
        />
      </Card>

      <VStack className="gap-[10px] mt-[8px]">
        <HStack className="items-baseline gap-[10px] px-[4px]">
          <Text className="text-[28px] font-bold">{streak.daysByYear[year] ?? 0}</Text>
          <Text className="text-[15px] text-grey">
            {t('journey.streak.yearDays', { year, count: streak.daysByYear[year] ?? 0 })}
          </Text>
        </HStack>
        <Card
          className="p-[14px] gap-[14px]"
          onLayout={event => {
            const width = event.nativeEvent.layout.width - 28
            if (Math.abs(width - yearWidth) > 0.5) setYearWidth(width)
          }}
        >
          <YearGrid
            layout={yearLayout}
            looks={yearLooks}
            labels={monthNames.map(name => name.short)}
            labelColor={theme.colors.grey}
            radius={radii.mark / 2}
            accessibilityLabel={t('journey.streak.yearLabel', {
              count: streak.daysByYear[year] ?? 0,
              year,
            })}
            monthLabels={monthLabels}
          />
          <JourneyLegend
            items={[
              { label: t('journey.legend.read'), color: primary },
              { label: t('journey.legend.elsewhere'), color: away },
              { label: t('journey.legend.caught'), ...caughtLook },
              { label: t('journey.legend.none'), color: unread },
            ]}
          />
        </Card>
      </VStack>

      <StreakHelpSheet sheetRef={helpRef} streak={streak} />
    </VStack>
  )
}

export default StreakTab
