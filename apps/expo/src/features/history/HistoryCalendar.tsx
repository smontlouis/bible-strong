import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, type View } from 'react-native'
import { personalContentIcons } from '~common/personalContent'
import Box, { HStack, usePageBottomInset, VStack } from '~common/ui/Box'
import { usePageEndRoom } from '~features/app-switcher/usePageEndRoom'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import IconTile from '~common/ui/IconTile'
import { ListSectionTitle } from '~common/ui/ListSection'
import MonthGrid from '~common/ui/MonthGrid'
import ScrollView from '~common/ui/ScrollView'
import Text from '~common/ui/Text'
import { colorWithOpacity } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors, type Universe } from '~themes/universeColors'
import { DayEntryTile, useDayEntryColor } from './DayEntryRow'
import type { DayEntry } from './historyDays'
import type { useHistoryMonth } from './useHistoryMonth'

const CELL_HEIGHT = 52
const TILE = 34
const RINGS = 12

/** The day's number, for a day that holds nothing. */
const PlainDay = ({ date, look }: { date: string; look: 'today' | 'past' | 'muted' }) => (
  <Box className="items-center justify-center" style={{ height: CELL_HEIGHT }}>
    <Box
      className={`w-[36px] h-[36px] rounded-full items-center justify-center ${look === 'today' ? 'bg-primary' : ''}`}
    >
      <Text
        className={`text-[15px] ${look === 'today' ? 'text-white font-bold' : look === 'muted' ? 'text-grey' : ''}`}
        style={{ opacity: look === 'muted' ? 0.5 : 1 }}
        allowFontScaling={false}
      >
        {Number(date.slice(8))}
      </Text>
    </Box>
  </Box>
)

/**
 * A day that holds something: the tile of what says the most of it, a second one behind when the
 * day holds another kind of thing, and its number in a pill.
 */
const FilledDay = ({
  date,
  entries,
  isToday,
  isOpen,
  onOpen,
}: {
  date: string
  entries: DayEntry[]
  isToday: boolean
  /** Its bubble holds its place. */
  isOpen: boolean
  onOpen: (day: View) => void
}) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const colorOf = useDayEntryColor()
  const ref = useRef<View>(null)
  const ground = theme.colors.surface
  const kindOf = (entry: DayEntry) =>
    entry.kind === 'visit' ? entry.item.type : entry.kind === 'done' ? entry.what : entry.kind
  const [main] = entries
  const other = entries.find(entry => kindOf(entry) !== kindOf(main))
  const day = Number(date.slice(8))
  const name = new Date(`${date}T12:00:00`).toLocaleDateString(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${t('history.day.count', { count: entries.length })}`}
      onPress={() => {
        if (ref.current) onOpen(ref.current)
      }}
      style={({ pressed }) => ({
        width: 46,
        height: CELL_HEIGHT,
        opacity: isOpen ? 0 : pressed ? 0.6 : 1,
      })}
    >
      {other && (
        <Box
          className="absolute left-[9px] top-[4px] w-[32px] h-[32px] rounded-[8px]"
          style={{
            backgroundColor: colorWithOpacity(colorOf(other), 0.42),
            transform: [{ rotate: '13deg' }],
          }}
        />
      )}
      <Box
        className="absolute left-[2.5px] top-[4.5px] rounded-[8px] border-[1.5px] border-surface bg-surface"
        style={{ transform: [{ rotate: day % 2 ? '-4deg' : '-2deg' }] }}
      >
        <DayEntryTile entry={main} size={TILE} ground={ground} />
      </Box>
      <Box
        className={`absolute right-0 bottom-[2px] min-w-[23px] h-[20px] px-[4px] rounded-full border-[1.5px] border-surface items-center justify-center ${isToday ? 'bg-link' : 'bg-light-primary'}`}
      >
        <Text
          className={`text-[11px] font-semibold ${isToday ? 'text-reverse' : ''}`}
          allowFontScaling={false}
        >
          {day}
        </Text>
      </Box>
    </Pressable>
  )
}

/** The rings that bind the month, over the top edge of its card. */
const Rings = () => {
  const theme = useTheme()
  return (
    <HStack
      pointerEvents="none"
      className="absolute left-[32px] right-[32px] top-[-9px] justify-between"
    >
      {Array.from({ length: RINGS }, (_, index) => (
        <Box key={index} className="w-[6px] h-[19px] rounded-full bg-canvas">
          <Box
            className="flex-1 rounded-full"
            style={{ backgroundColor: colorWithOpacity(theme.colors.grey, 0.5) }}
          />
        </Box>
      ))}
    </HStack>
  )
}

const RecapNumber = ({
  icon,
  universe,
  count,
  label,
}: {
  icon: React.ComponentProps<typeof FeatherIcon>['name']
  universe: Universe
  count: number
  label: string
}) => {
  const theme = useTheme()
  const { foreground, background } = resolveUniverseColors(theme.colors, universe)
  return (
    <VStack accessible className="flex-1 min-w-0 items-center gap-[6px]">
      <IconTile bg={background}>
        <FeatherIcon name={icon} size={17} color={foreground} />
      </IconTile>
      <Text className="text-[18px] leading-[22px] font-bold">{count}</Text>
      <Text className="text-[12px] leading-[17px] text-grey" numberOfLines={1}>
        {label}
      </Text>
    </VStack>
  )
}

/** The History as a calendar (ADR-0135): what each day held, and the month in a few numbers. */
const HistoryCalendar = ({
  data: { today, month, firstMonth, days, recap },
  openDate,
  onMonthChange,
  onOpenDay,
}: {
  data: ReturnType<typeof useHistoryMonth>
  openDate?: string
  onMonthChange: (month: string) => void
  onOpenDay: (date: string, day: View) => void
}) => {
  const { t, i18n } = useTranslation()
  const bottomInset = usePageBottomInset()
  const endRoom = usePageEndRoom(48)
  const monthName = new Date(`${month}-01T12:00:00`).toLocaleDateString(i18n.language, {
    month: 'long',
  })
  return (
    <ScrollView
      backgroundColor="canvas"
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: 30,
        paddingBottom: endRoom + bottomInset,
        alignItems: 'center',
      }}
    >
      <VStack className="w-[100%] max-w-[480px]">
        <Box>
          {/* The next months, under the one shown. */}
          <Box className="absolute left-[7px] right-[7px] bottom-[-10px] h-[60px] rounded-[16px] bg-surface opacity-50" />
          <Box className="absolute left-[3px] right-[3px] bottom-[-5px] h-[60px] rounded-[16px] bg-surface opacity-80" />
          <Card className="px-[14px] pt-[20px] pb-[12px]">
            <MonthGrid
              month={month}
              first={firstMonth}
              last={today.slice(0, 7)}
              onMonthChange={onMonthChange}
              weekday="short"
              titleClassName="text-[18px] pl-[6px]"
              renderDay={(date, inMonth) => {
                const entries = inMonth ? days[date] : undefined
                if (entries)
                  return (
                    <FilledDay
                      date={date}
                      entries={entries}
                      isToday={date === today}
                      isOpen={date === openDate}
                      onOpen={day => onOpenDay(date, day)}
                    />
                  )
                return (
                  <PlainDay
                    date={date}
                    look={!inMonth || date > today ? 'muted' : date === today ? 'today' : 'past'}
                  />
                )
              }}
            />
          </Card>
          <Rings />
        </Box>
        <ListSectionTitle className="mt-[32px]">
          {t('history.recap.title', { month: monthName })}
        </ListSectionTitle>
        <Card className="flex-row px-[6px] py-[14px]">
          <RecapNumber
            icon="book-open"
            universe="bible"
            count={recap.chapters}
            label={t('history.recap.chapters', { count: recap.chapters })}
          />
          <RecapNumber
            icon={personalContentIcons.highlights}
            universe="highlights"
            count={recap.highlights}
            label={t('history.recap.highlights', { count: recap.highlights })}
          />
          <RecapNumber
            icon={personalContentIcons.notes}
            universe="notes"
            count={recap.notes}
            label={t('history.recap.notes', { count: recap.notes })}
          />
          <RecapNumber
            icon={personalContentIcons.study}
            universe="study"
            count={recap.studies}
            label={t('history.recap.studies', { count: recap.studies })}
          />
        </Card>
      </VStack>
    </ScrollView>
  )
}

export default HistoryCalendar
