import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg'
import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import Card from '~common/ui/Card'
import { twMerge } from '~common/ui/classNames'
import { ListSeparator } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { getBiblePart, getBiblePartColors, type BiblePart } from '~themes/bibleBookColors'
import { colorWithOpacity, resolveThemeColor } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import { getEntitySliceTitle } from '../entitySliceTitle'
import { formatPlanDate } from '../PlanScreen/PlanDayStrip'
import { getPlanDayDate } from '../readingCalendar'
import { DEMANDING_MINUTES, MAX_DAY_MINUTES, minutesOf, passagesToSlices } from './customPlan'
import type { CustomPlanDraft, DraftEstimate } from './customPlanDraft'
import { Rise } from './CreatePlanControls'
import type { GeneratedDay } from './generator'

/** "12 min", "1 h 05". */
export const formatMinutes = (minutes: number) => {
  const rounded = Math.max(1, Math.round(minutes))
  if (rounded < 60) return `${rounded} min`
  return `${Math.floor(rounded / 60)} h ${String(rounded % 60).padStart(2, '0')}`
}

const dayLabel = (day: GeneratedDay, t: (key: string) => string) =>
  passagesToSlices(day.passages)
    .map(slice => getEntitySliceTitle(slice, t as never))
    .join(' ; ')

const dayPart = (day: GeneratedDay): BiblePart =>
  getBiblePart((day.passages[0] ?? day.extras[0]).book)

/** The tint behind the verdict, and the colour of its text. */
const VERDICT_STYLE = {
  comfortable: { tint: 'success', opacity: 0.16, text: 'text-default' },
  steady: { tint: 'primary', opacity: 0.12, text: 'text-default' },
  demanding: { tint: 'secondary', opacity: 0.2, text: 'text-default' },
  impossible: { tint: 'quart', opacity: 0.12, text: 'text-quart' },
} as const

/** The minutes of each day, a bar a day, coloured by the part of the Bible it reads. */
const DaysChart = ({ draft, estimate, lang }: SummaryProps) => {
  const theme = useTheme()
  const [width, setWidth] = useState(0)
  const height = 120
  const days = estimate.plan.days
  const minutes = days.map(day => minutesOf(day.words, draft.speed, lang))
  const top = Math.max(10, ...minutes) * 1.1
  const left = 30
  const inner = Math.max(0, width - left - 4)
  const bar = inner / days.length
  const y = (value: number) => 6 + (height - 24) * (1 - Math.min(value, top) / top)
  const paths = new Map<BiblePart, string[]>()
  days.forEach((day, index) => {
    const part = dayPart(day)
    const w = Math.max(bar - (bar > 3 ? 1 : 0), 0.6)
    const path = `M${(left + index * bar).toFixed(1)} ${height - 18}h${w.toFixed(2)}V${y(minutes[index]).toFixed(1)}h-${w.toFixed(2)}z`
    paths.set(part, [...(paths.get(part) ?? []), path])
  })
  const step = top > 240 ? 60 : top > 90 ? 30 : top > 40 ? 10 : 5
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, index) => index * step)
  return (
    <Box
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={{ height }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {width > 0 && (
        <Svg width={width} height={height}>
          {ticks.map(tick => (
            <Line
              key={tick}
              x1={left}
              x2={width - 4}
              y1={y(tick)}
              y2={y(tick)}
              stroke={theme.colors.separator}
            />
          ))}
          {ticks.map(tick => (
            <SvgText
              key={`label-${tick}`}
              x={left - 6}
              y={y(tick) + 4}
              fontSize={11}
              textAnchor="end"
              fill={theme.colors.grey}
            >
              {tick}
            </SvgText>
          ))}
          {[...paths.entries()].map(([part, list]) => (
            <Path key={part} d={list.join('')} fill={getBiblePartColors(part, theme).accent} />
          ))}
          {[DEMANDING_MINUTES, MAX_DAY_MINUTES]
            .filter(limit => top > limit * 0.9)
            .map(limit => (
              <Line
                key={limit}
                x1={left}
                x2={width - 4}
                y1={y(limit)}
                y2={y(limit)}
                stroke={limit === MAX_DAY_MINUTES ? theme.colors.quart : theme.colors.secondary}
                strokeDasharray="4 4"
              />
            ))}
        </Svg>
      )}
    </Box>
  )
}

type SummaryProps = {
  draft: CustomPlanDraft
  estimate: DraftEstimate
  lang: 'fr' | 'en'
}

export const CreatePlanSummary = ({
  draft,
  estimate,
  lang,
  title,
  shortest,
  onUseDays,
}: SummaryProps & {
  title: string
  /** The fewest days that keep each day under three hours, when this plan goes over. */
  shortest?: number
  onUseDays: (days: number) => void
}) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const { plan, average, lightest, heaviest, verdict } = estimate
  const weekdays = draft.weekdays.length === 7 ? undefined : draft.weekdays
  const dateOf = (day: number) => getPlanDayDate(draft.startDate, day, weekdays)
  const last = dateOf(plan.days.length)
  const first = plan.days[0]
  const style = VERDICT_STYLE[verdict]
  const parts = [...new Set(plan.days.map(dayPart))]
  return (
    <Rise step className="gap-[14px]">
      <Text className="text-grey text-[12px] font-bold uppercase tracking-[1px]">
        {t('customPlan.summary')}
      </Text>
      <Text
        accessibilityRole="header"
        className="text-default font-bold text-[28px] leading-[34px]"
      >
        {title}
      </Text>
      <Rise index={0}>
        <Box
          className="rounded-[16px] px-[16px] py-[14px] gap-[12px]"
          style={{
            backgroundColor: colorWithOpacity(resolveThemeColor(theme, style.tint), style.opacity),
          }}
        >
          <Text className={twMerge('text-[15px] leading-[22px]', style.text)}>
            <Text className={twMerge('font-bold', style.text)}>
              {t(`customPlan.verdict.${verdict}`)}
            </Text>{' '}
            {t(`customPlan.verdict.${verdict}Detail`, {
              lightest: formatMinutes(lightest),
              heaviest: formatMinutes(heaviest),
            })}
          </Text>
          {verdict === 'impossible' && shortest !== undefined && (
            <Box className="flex-row">
              <Button small onPress={() => onUseDays(shortest)}>
                {t('customPlan.useDays', { count: shortest })}
              </Button>
            </Box>
          )}
        </Box>
      </Rise>
      <Box className="flex-row gap-[10px]">
        {[
          [formatMinutes(average), t('customPlan.figures.average')],
          [String(plan.days.length), t('customPlan.figures.days')],
          [
            last ? formatPlanDate(last, i18n.language, { day: 'numeric', month: 'short' }) : '—',
            last
              ? t('customPlan.figures.lastDay', { year: last.slice(0, 4) })
              : t('customPlan.figures.lastDayUnknown'),
          ],
        ].map(([value, label], index) => (
          <Rise key={label} index={index + 1} className="flex-1">
            <Card className="px-[14px] py-[12px] gap-[2px]">
              <Text className="text-default font-bold text-[22px]">{value}</Text>
              <Text className="text-grey text-[13px]">{label}</Text>
            </Card>
          </Rise>
        ))}
      </Box>
      <Rise index={4}>
        <Card className="p-[16px] gap-[4px]">
          <Text className="text-default font-bold text-[18px]">
            {t('readingPlans.dayLabel', { day: 1, label: dayLabel(first, t) })}
          </Text>
          <Text className="text-grey text-[14px]">
            {[
              formatPlanDate(dateOf(1) ?? draft.startDate, i18n.language, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              }),
              t('customPlan.about', {
                minutes: formatMinutes(minutesOf(first.words, draft.speed, lang)),
              }),
            ].join(' · ')}
          </Text>
          <Box className="mt-[10px]">
            {[...first.passages, ...first.extras].map((passage, index) => {
              const [slice] = passagesToSlices([passage])
              return (
                <Box key={index}>
                  {index > 0 && <ListSeparator inset={0} />}
                  <Box className="flex-row items-center justify-between py-[10px] gap-[12px]">
                    <Text className="text-default text-[16px] flex-1">
                      {getEntitySliceTitle(slice, t)}
                      {index >= first.passages.length ? ` · ${t('customPlan.ofTheDay')}` : ''}
                    </Text>
                    <Text className="text-grey text-[13px]">
                      {formatMinutes(minutesOf(passage.words, draft.speed, lang))}
                    </Text>
                  </Box>
                </Box>
              )
            })}
          </Box>
        </Card>
      </Rise>
      {plan.days.length > 1 && (
        <Rise index={5}>
          <Text className="text-grey text-[13px] mb-[8px] mt-[6px]">
            {t('readingPlans.upNext')}
          </Text>
          <Card>
            {plan.days.slice(1, 5).map((day, index) => {
              const date = dateOf(index + 2)
              return (
                <Box key={index}>
                  {index > 0 && <ListSeparator inset={16} />}
                  <Box className="flex-row items-center px-[16px] py-[11px] gap-[12px]">
                    <Box className="flex-1 gap-[2px]">
                      <Text className="text-grey text-[13px]">
                        {[
                          t('readingPlans.day', { day: index + 2 }),
                          date &&
                            formatPlanDate(date, i18n.language, {
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                            }),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                      <Text className="text-default text-[15px]" numberOfLines={2}>
                        {dayLabel(day, t) ||
                          day.extras
                            .map(extra => getEntitySliceTitle(passagesToSlices([extra])[0], t))
                            .join(' ; ')}
                      </Text>
                    </Box>
                    <Text className="text-grey text-[13px]">
                      {formatMinutes(minutesOf(day.words, draft.speed, lang))}
                    </Text>
                  </Box>
                </Box>
              )
            })}
          </Card>
        </Rise>
      )}
      <Rise index={6}>
        <Text className="text-grey text-[13px] mb-[8px] mt-[6px]">
          {t('customPlan.chartTitle')}
        </Text>
        <Card className="p-[16px] gap-[10px]">
          <DaysChart draft={draft} estimate={estimate} lang={lang} />
          <Box className="flex-row flex-wrap gap-x-[14px] gap-y-[6px]">
            {parts.map(part => (
              <Box key={part} className="flex-row items-center gap-[6px]">
                <Box
                  className="w-[10px] h-[10px] rounded-[4px]"
                  style={{ backgroundColor: getBiblePartColors(part, theme).accent }}
                />
                <Text className="text-grey text-[12px]">{t(`customPlan.parts.${part}`)}</Text>
              </Box>
            ))}
          </Box>
        </Card>
      </Rise>
    </Rise>
  )
}
