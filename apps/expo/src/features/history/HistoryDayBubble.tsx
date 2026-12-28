import format from 'date-fns/format'
import { useIsFocused } from 'expo-router'
import { useEffect, useEffectEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native'
import Animated, { FadeOut, useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import Box, { HStack } from '~common/ui/Box'
import { floatingShadow } from '~common/ui/surfaces'
import Text from '~common/ui/Text'
import { subscribeToHardwareBackPress } from '~helpers/hardwareBackPress'
import { getDateLocale } from '~helpers/languageUtils'
import useLanguage from '~helpers/useLanguage'
import { colorWithOpacity } from '~themes/colorValues'
import { isDarkTheme } from '~themes/bibleBookColors'
import { useTheme } from '~themes/ThemeProvider'
import {
  BUBBLE_RADIUS,
  DAY_CIRCLE,
  FILLET,
  layoutBubble,
  NECK_REACH,
  NECK_WIDTH,
  neckPath,
} from './bubbleLayout'
import { DAY_ENTRY_HEIGHT, DayEntryRow } from './DayEntryRow'
import { inDayOrder, type DayEntry } from './historyDays'

const HEADER_HEIGHT = 50
const LIST_PADDING = 6
const NECK_BOX = NECK_REACH + NECK_WIDTH / 2

export type OpenDay = {
  date: string
  /** The day's centre on the page, and the page itself. */
  center: { x: number; y: number }
  page: { width: number; height: number }
}

/**
 * A day of the calendar, opened: a bubble that grows from the day and holds everything done on it.
 * The page dims behind; touching it closes the bubble.
 */
const HistoryDayBubble = ({
  day: { date, center, page },
  entries,
  onClose,
}: {
  day: OpenDay
  entries: DayEntry[]
  onClose: () => void
}) => {
  const { t, i18n } = useTranslation()
  const lang = useLanguage()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  const reducedMotion = useReducedMotion()
  const close = useEffectEvent(onClose)

  // Only while the page shows: an entry opened over it takes Back for itself.
  const isFocused = useIsFocused()
  useEffect(() => {
    if (!isFocused) return
    return subscribeToHardwareBackPress(() => {
      close()
      return true
    })
  }, [isFocused])
  useEffect(() => {
    if (Platform.OS !== 'web' || !isFocused) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    globalThis.addEventListener?.('keydown', onKey)
    return () => globalThis.removeEventListener?.('keydown', onKey)
  }, [isFocused])

  const scale = Math.max(1, fontScale)
  const layout = layoutBubble({
    center,
    page,
    insets,
    contentHeight: scale * (HEADER_HEIGHT + entries.length * DAY_ENTRY_HEIGHT) + 2 * LIST_PADDING,
  })
  const { above, neckLeft, flushLeft, flushRight } = layout
  const ground = theme.colors.surfaceRaised
  const title = new Date(`${date}T12:00:00`).toLocaleDateString(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  const corner = (flush: boolean) => (flush ? 0 : BUBBLE_RADIUS)
  const locale = getDateLocale(lang)

  return (
    <Animated.View
      style={StyleSheet.absoluteFill}
      exiting={reducedMotion ? undefined : FadeOut.duration(120)}
      accessibilityViewIsModal
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('history.day.close')}
        onPress={onClose}
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: isDarkTheme(theme)
              ? 'rgba(0,0,0,0.5)'
              : colorWithOpacity(theme.colors.default, 0.28),
          },
        ]}
      />
      <Animated.View
        style={{
          position: 'absolute',
          left: layout.left,
          top: layout.top,
          width: layout.width,
          height: layout.height,
          transformOrigin: [
            neckLeft + NECK_WIDTH / 2,
            above ? layout.height + NECK_REACH : -NECK_REACH,
            0,
          ],
          ...(!reducedMotion && {
            animationName: {
              from: { opacity: 0, transform: [{ scale: 0.8 }] },
              to: { opacity: 1, transform: [{ scale: 1 }] },
            },
            animationDuration: 200,
            animationTimingFunction: 'ease-out',
          }),
        }}
      >
        <Box
          className="flex-1 border-continuous bg-surface-raised"
          style={{
            ...floatingShadow,
            borderTopLeftRadius: corner(!above && flushLeft),
            borderTopRightRadius: corner(!above && flushRight),
            borderBottomLeftRadius: corner(above && flushLeft),
            borderBottomRightRadius: corner(above && flushRight),
          }}
        >
          <HStack
            className="mx-[16px] items-center justify-between gap-[12px] border-separator"
            style={{
              minHeight: HEADER_HEIGHT * scale,
              borderBottomWidth: StyleSheet.hairlineWidth,
            }}
          >
            <Text
              accessibilityRole="header"
              className="text-[16px] font-bold flex-1"
              numberOfLines={1}
            >
              {title.charAt(0).toUpperCase() + title.slice(1)}
            </Text>
            <Text className="text-[13px] text-grey">
              {t('history.day.count', { count: entries.length })}
            </Text>
          </HStack>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingVertical: LIST_PADDING }}
            showsVerticalScrollIndicator={false}
          >
            {inDayOrder(entries).map(entry => (
              <DayEntryRow
                key={entry.key}
                entry={entry}
                ground={ground}
                time={entry.time ? format(entry.time, 'p', { locale }) : undefined}
              />
            ))}
          </ScrollView>
        </Box>
        <Box
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: neckLeft - FILLET,
            top: above ? layout.height : -NECK_BOX,
            width: NECK_WIDTH + 2 * FILLET,
            height: NECK_BOX,
            transform: [{ scaleY: above ? 1 : -1 }],
          }}
        >
          <Svg width="100%" height="100%" style={{ overflow: 'visible' }}>
            <Path d={neckPath(flushLeft, flushRight)} fill={ground} />
          </Svg>
        </Box>
        <Box
          pointerEvents="none"
          className="items-center justify-center rounded-full bg-default"
          style={{
            position: 'absolute',
            left: neckLeft + (NECK_WIDTH - DAY_CIRCLE) / 2,
            top: (above ? layout.height + NECK_REACH : -NECK_REACH) - DAY_CIRCLE / 2,
            width: DAY_CIRCLE,
            height: DAY_CIRCLE,
          }}
        >
          <Text className="text-[15px] font-bold text-reverse" allowFontScaling={false}>
            {Number(date.slice(8))}
          </Text>
        </Box>
      </Animated.View>
    </Animated.View>
  )
}

export default HistoryDayBubble
