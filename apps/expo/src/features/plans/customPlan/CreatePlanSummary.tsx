import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, Pressable } from 'react-native'
import Svg, { Line } from 'react-native-svg'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import Card from '~common/ui/Card'
import { twMerge } from '~common/ui/classNames'
import { FeatherIcon } from '~common/ui/Icon'
import { ListSeparator } from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { getBiblePart, getBiblePartColors, type BiblePart } from '~themes/bibleBookColors'
import { colorWithOpacity, resolveThemeColor } from '~themes/colorValues'
import { useTheme } from '~themes/ThemeProvider'
import { getEntitySliceTitle } from '../entitySliceTitle'
import { formatPlanDate } from '../PlanScreen/PlanDayStrip'
import { getPlanDayDate } from '../readingCalendar'
import { minutesOf, passagesToSlices } from './customPlan'
import type { CustomPlanDraft, DraftEstimate } from './customPlanDraft'
import { Rise } from './CreatePlanControls'
import type { GeneratedDay, Passage } from './generator'

/** "12 min", "1 h 05". */
export const formatMinutes = (minutes: number) => {
  const rounded = Math.max(1, Math.round(minutes))
  if (rounded < 60) return `${rounded} min`
  return `${Math.floor(rounded / 60)} h ${String(rounded % 60).padStart(2, '0')}`
}

export const sliceTitle = (passages: readonly Passage[], t: (key: string) => string) =>
  passagesToSlices(passages)
    .map(slice => getEntitySliceTitle(slice, t as never))
    .join(' ; ')

/** Whole chapters that follow each other make one row, as in the day's title. */
export const passageRows = (passages: readonly Passage[]) =>
  passages.reduce<Passage[][]>((rows, passage) => {
    const last = rows[rows.length - 1]
    if (last && passagesToSlices([...last, passage]).length === 1) last.push(passage)
    else rows.push([passage])
    return rows
  }, [])

const wordsOf = (passages: readonly Passage[]) =>
  passages.reduce((sum, passage) => sum + passage.words, 0)

const dayPart = (day: GeneratedDay): BiblePart =>
  getBiblePart((day.passages[0] ?? day.extras[0]).book)

/** The tint behind the verdict, and the colour of its text. */
const VERDICT_STYLE = {
  comfortable: { tint: 'success', opacity: 0.16, text: 'text-default', icon: 'check-circle' },
  steady: { tint: 'primary', opacity: 0.12, text: 'text-default', icon: 'clock' },
  demanding: { tint: 'secondary', opacity: 0.2, text: 'text-default', icon: 'alert-triangle' },
  impossible: { tint: 'quart', opacity: 0.12, text: 'text-quart', icon: 'x-circle' },
} as const

/** The steps the summary's sentence sends back to. */
export type SummaryStep = 'version' | 'duration' | 'weekdays' | 'extras' | 'speed' | 'name'

type SummaryProps = {
  draft: CustomPlanDraft
  estimate: DraftEstimate
  lang: 'fr' | 'en'
}

const LONG_DATE = { weekday: 'long', day: 'numeric', month: 'long' } as const

/** « vendredi 11 décembre », with the year when it is not this one. */
export const longDateLabel = (date: string, language: string) =>
  formatPlanDate(date, language, {
    ...LONG_DATE,
    ...(Number(date.slice(0, 4)) !== new Date().getFullYear() ? { year: 'numeric' } : {}),
  })

/** A civil date's month, as "2026-12". */
const monthOf = (date: string) => date.slice(0, 7)

const addMonths = (month: string, count: number) => {
  const [year, index] = month.split('-').map(Number)
  const next = new Date(Date.UTC(year, index - 1 + count, 1))
  return next.toISOString().slice(0, 7)
}

/**
 * « Du jeudi 10 décembre au jeudi 24 décembre, environ 2 h 51 par jour, dans la Bible Darby, avec
 * un psaume chaque jour. » Each value is underlined and opens the step that sets it; without
 * `onEditStep`, a plain sentence.
 */
export const PlanSentence = ({
  draft,
  values,
  onEditStep,
}: {
  draft: CustomPlanDraft
  values: Record<'start' | 'end' | 'minutes' | 'bible', string>
  onEditStep?: (step: SummaryStep) => void
}) => {
  const { t } = useTranslation()
  const everyDay = draft.weekdays.length === 7
  const extras = draft.dailyPsalm
    ? draft.dailyProverb
      ? 'both'
      : 'psalm'
    : draft.dailyProverb
      ? 'proverb'
      : undefined
  const sameDay = values.start === values.end
  const template = t(sameDay ? 'customPlan.story.oneDay' : 'customPlan.story.sentence')
    .replace('[days]', everyDay ? '' : t('customPlan.story.days'))
    .replace('[extras]', extras ? t('customPlan.story.extras') : '')
  const links: Record<string, { label: string; step: SummaryStep; hint: string }> = {
    start: { label: values.start, step: 'weekdays', hint: t('customPlan.story.editStart') },
    end: { label: values.end, step: 'duration', hint: t('customPlan.story.editEnd') },
    days: {
      label: t(`customPlan.story.weekdays.${weekdaysKey(draft.weekdays)}`),
      step: 'weekdays',
      hint: t('customPlan.story.editDays'),
    },
    minutes: { label: values.minutes, step: 'duration', hint: t('customPlan.story.editMinutes') },
    bible: { label: values.bible, step: 'version', hint: t('customPlan.story.editBible') },
    extras: {
      label: extras ? t(`customPlan.story.extrasValue.${extras}`) : '',
      step: 'extras',
      hint: t('customPlan.story.editExtras'),
    },
  }
  const pieces = template.split(/(\[\w+\])/).map(piece => {
    const link = links[piece.slice(1, -1)]
    return link ? { text: link.label, link } : { text: piece }
  })
  const className = 'text-grey text-[17px] leading-[27px] text-center'
  if (!onEditStep)
    return <Text className={className}>{pieces.map(piece => piece.text).join('')}</Text>
  return <LinkedText pieces={pieces} onEditStep={onEditStep} className={className} />
}

/**
 * Text whose values are underlined with dashes and open the step that sets them. The web lowers
 * the line in CSS; iOS draws it on the baseline, against the letters, so there the words are laid
 * out one by one and each value gets its own dashes. A screen reader then reads the whole text,
 * the values being actions.
 */
const LinkedText = ({
  pieces,
  onEditStep,
  className,
  header,
}: {
  pieces: SentencePiece[]
  onEditStep: (step: SummaryStep) => void
  className: string
  header?: boolean
}) => {
  const theme = useTheme()
  const dash = colorWithOpacity(theme.colors.grey, 0.7)
  if (Platform.OS === 'web')
    return (
      <Text accessibilityRole={header ? 'header' : undefined} className={className}>
        {pieces.map(({ text, link }, index) =>
          link ? (
            <Text
              key={index}
              accessibilityRole="link"
              accessibilityHint={link.hint}
              onPress={() => onEditStep(link.step)}
              className={className}
              style={
                {
                  textDecorationLine: 'underline',
                  textDecorationStyle: 'dashed',
                  textDecorationColor: dash,
                  textUnderlineOffset: 6,
                  textDecorationThickness: 1,
                } as object
              }
            >
              {text}
            </Text>
          ) : (
            text
          )
        )}
      </Text>
    )
  const actions = pieces.flatMap(({ link }) => (link ? [link] : []))
  return (
    <Box
      accessible
      accessibilityRole={header ? 'header' : 'text'}
      accessibilityLabel={pieces.map(piece => piece.text).join('')}
      accessibilityActions={actions.map(link => ({ name: link.step, label: link.hint }))}
      onAccessibilityAction={event => onEditStep(event.nativeEvent.actionName as SummaryStep)}
      className="flex-row flex-wrap justify-center"
    >
      {sentenceWords(pieces).map((word, index) => (
        <Box key={index} className="flex-row">
          {word.map(({ text, link }, segment) =>
            link ? (
              <Pressable key={segment} onPress={() => onEditStep(link.step)}>
                <Text className={className}>{text}</Text>
                <Svg
                  width="100%"
                  height={2}
                  style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
                >
                  <Line
                    x1={0}
                    x2="100%"
                    y1={1}
                    y2={1}
                    stroke={dash}
                    strokeWidth={1}
                    strokeDasharray="3 2"
                  />
                </Svg>
              </Pressable>
            ) : (
              <Text key={segment} className={className}>
                {text}
              </Text>
            )
          )}
        </Box>
      ))}
    </Box>
  )
}

type SentencePiece = {
  text: string
  link?: { label: string; step: SummaryStep; hint: string }
}

/**
 * The sentence cut into words, each a list of pieces: a value and the comma after it stay
 * together, and the space inside a value stays underlined with it.
 */
const sentenceWords = (pieces: SentencePiece[]) => {
  const words: SentencePiece[][] = [[]]
  pieces.forEach(({ text, link }) => {
    text.split(' ').forEach((part, index, parts) => {
      const last = index === parts.length - 1
      // A space inside a value belongs to it; one after plain text closes the word.
      const piece = part + (last ? '' : ' ')
      if (piece) words[words.length - 1].push({ text: piece, link })
      if (!last) words.push([])
    })
  })
  return words.filter(word => word.length)
}

const weekdaysKey = (weekdays: readonly number[]) => {
  const same = (list: readonly number[]) =>
    list.length === weekdays.length && list.every(day => weekdays.includes(day))
  if (same([1, 2, 3, 4, 5])) return 'weekdays'
  if (same([1, 2, 3, 4, 5, 6])) return 'notSunday'
  return 'some'
}

/** A round arrow button. */
const ArrowButton = ({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'chevron-left' | 'chevron-right'
  label: string
  disabled?: boolean
  onPress: () => void
}) => (
  <Link
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    className={twMerge(
      'w-[40px] h-[40px] rounded-full border border-border items-center justify-center',
      disabled && 'opacity-30'
    )}
  >
    <FeatherIcon name={icon} size={18} color="default" />
  </Link>
)

/**
 * The plan's days on a month calendar, each tinted by the part of the Bible it reads. A day
 * pressed shows its reading below.
 */
const PlanCalendar = ({
  draft,
  estimate,
  lang,
  dates,
  selected,
  onSelect,
}: SummaryProps & {
  /** The date of each day of the plan. */
  dates: string[]
  selected: number
  onSelect: (index: number) => void
}) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const days = estimate.plan.days
  const byDate = useMemo(() => new Map(dates.map((date, index) => [date, index])), [dates])
  const firstMonth = monthOf(dates[0])
  const lastMonth = monthOf(dates[dates.length - 1])
  // The month browsed with the arrows, until another day is picked.
  const [shown, setShown] = useState<{ month: string; selected: number }>()
  const month = shown?.selected === selected ? shown.month : monthOf(dates[selected])
  // Monday first in French, Sunday first in English, as on the reading days step.
  const mondayFirst = !i18n.language.startsWith('en')
  const [year, monthIndex] = month.split('-').map(Number)
  const daysInMonth = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate()
  const firstWeekday = new Date(Date.UTC(year, monthIndex - 1, 1)).getUTCDay()
  const offset = mondayFirst ? (firstWeekday + 6) % 7 : firstWeekday
  const cells: (number | undefined)[] = [
    ...Array.from({ length: offset }, () => undefined),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]
  while (cells.length % 7) cells.push(undefined)
  const heads = Array.from({ length: 7 }, (_, index) =>
    formatPlanDate(`2026-11-${String((mondayFirst ? 16 : 15) + index)}`, i18n.language, {
      weekday: 'narrow',
    })
  )
  const several = firstMonth !== lastMonth
  const title = formatPlanDate(`${month}-15`, i18n.language, { month: 'long', year: 'numeric' })
  // The parts read in the month shown.
  const parts = [
    ...new Set(days.filter((_, dayIndex) => monthOf(dates[dayIndex]) === month).map(dayPart)),
  ]
  return (
    <Card className="px-[12px] pt-[12px] pb-[14px]">
      <Box className="flex-row items-center gap-[8px] px-[4px] pb-[8px]">
        <Text accessibilityRole="header" className="flex-1 text-default font-bold text-[17px]">
          {title.charAt(0).toUpperCase() + title.slice(1)}
        </Text>
        {several && (
          <>
            <ArrowButton
              icon="chevron-left"
              label={t('customPlan.calendar.previousMonth')}
              disabled={month <= firstMonth}
              onPress={() => setShown({ month: addMonths(month, -1), selected })}
            />
            <ArrowButton
              icon="chevron-right"
              label={t('customPlan.calendar.nextMonth')}
              disabled={month >= lastMonth}
              onPress={() => setShown({ month: addMonths(month, 1), selected })}
            />
          </>
        )}
      </Box>
      <Box className="flex-row">
        {heads.map((head, index) => (
          <Text key={index} className="flex-1 text-center text-grey text-[12px] pb-[6px]">
            {head}
          </Text>
        ))}
      </Box>
      {Array.from({ length: cells.length / 7 }, (_, week) => (
        <Box key={week} className="flex-row">
          {cells.slice(week * 7, week * 7 + 7).map((day, column) => {
            if (!day) return <Box key={column} className="flex-1 h-[46px]" />
            const date = `${month}-${String(day).padStart(2, '0')}`
            const index = byDate.get(date)
            if (index === undefined)
              return (
                <Box key={column} className="flex-1 h-[46px] items-center justify-center">
                  <Text className="text-grey text-[15px]">{day}</Text>
                </Box>
              )
            const accent = getBiblePartColors(dayPart(days[index]), theme).accent
            const isSelected = index === selected
            return (
              <Box key={column} className="flex-1 h-[46px] items-center justify-center">
                <Link
                  onPress={() => onSelect(index)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${formatPlanDate(date, i18n.language, LONG_DATE)}, ${t(
                    'readingPlans.day',
                    { day: index + 1 }
                  )}, ${formatMinutes(minutesOf(days[index].words, draft.speed, lang))}`}
                  className="w-[40px] h-[40px] rounded-full items-center justify-center gap-[2px]"
                  style={{
                    backgroundColor: colorWithOpacity(accent, 0.2),
                    borderWidth: 2,
                    borderColor: isSelected ? theme.colors.primary : 'transparent',
                  }}
                >
                  <Text className="text-default font-bold text-[15px] leading-[17px]">{day}</Text>
                  <Box
                    className="w-[4px] h-[4px] rounded-full"
                    style={{ backgroundColor: accent }}
                  />
                </Link>
              </Box>
            )
          })}
        </Box>
      ))}
      <Box className="flex-row flex-wrap gap-x-[14px] gap-y-[6px] px-[4px] pt-[10px]">
        {parts.map(part => (
          <Box key={part} className="flex-row items-center gap-[6px]">
            <Box
              className="w-[8px] h-[8px] rounded-full"
              style={{ backgroundColor: getBiblePartColors(part, theme).accent }}
            />
            <Text className="text-grey text-[12px]">{t(`customPlan.parts.${part}`)}</Text>
          </Box>
        ))}
      </Box>
    </Card>
  )
}

/** The reading of the day picked on the calendar, with the arrows to the day before and after. */
const DayCard = ({
  draft,
  estimate,
  lang,
  date,
  index,
  onSelect,
}: SummaryProps & { date: string; index: number; onSelect: (index: number) => void }) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const days = estimate.plan.days
  const day = days[index]
  return (
    <Card className="px-[16px] pt-[14px] pb-[4px]">
      <Box className="flex-row items-center gap-[8px]">
        <Box className="flex-1 gap-[2px]">
          <Text className="text-grey text-[13px]">
            {formatPlanDate(date, i18n.language, LONG_DATE)}
          </Text>
          <Text accessibilityRole="header" className="text-default font-bold text-[19px]">
            {[
              t('readingPlans.day', { day: index + 1 }),
              formatMinutes(minutesOf(day.words, draft.speed, lang)),
            ].join(' · ')}
          </Text>
        </Box>
        <ArrowButton
          icon="chevron-left"
          label={t('customPlan.calendar.previousDay')}
          disabled={index === 0}
          onPress={() => onSelect(index - 1)}
        />
        <ArrowButton
          icon="chevron-right"
          label={t('customPlan.calendar.nextDay')}
          disabled={index === days.length - 1}
          onPress={() => onSelect(index + 1)}
        />
      </Box>
      <Box className="mt-[8px]">
        {/* The psalm and the proverb come last, as in the plan's days. */}
        {[...passageRows(day.passages), ...day.extras.map(extra => [extra])].map(
          (row, rowIndex) => (
            <Box key={rowIndex}>
              <ListSeparator inset={0} />
              <Box className="flex-row items-center py-[11px] gap-[12px]">
                <Box
                  className="w-[4px] self-stretch rounded-full"
                  style={{
                    backgroundColor: getBiblePartColors(getBiblePart(row[0].book), theme).accent,
                  }}
                />
                <Text className="text-default text-[16px] flex-1">{sliceTitle(row, t)}</Text>
                <Text className="text-grey text-[13px]">
                  {formatMinutes(minutesOf(wordsOf(row), draft.speed, lang))}
                </Text>
              </Box>
            </Box>
          )
        )}
      </Box>
    </Card>
  )
}

export const CreatePlanSummary = ({
  draft,
  estimate,
  lang,
  title,
  shortest,
  onUseDays,
  onEditStep,
  eyebrow,
  versionLabel,
}: SummaryProps & {
  title: string
  /** The Bible the plan is read in, by name. */
  versionLabel: string
  /** The step label above the title. */
  eyebrow: ReactNode
  /** The fewest days that keep each day under three hours, when this plan goes over. */
  shortest?: number
  onUseDays: (days: number) => void
  /** Opens the step that sets a value of the summary's sentence. */
  onEditStep: (step: SummaryStep) => void
}) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const { plan, average, lightest, heaviest, verdict } = estimate
  const dates = useMemo(() => {
    const weekdays = draft.weekdays.length === 7 ? undefined : draft.weekdays
    return plan.days.map(
      (_, index) => getPlanDayDate(draft.startDate, index + 1, weekdays) ?? draft.startDate
    )
  }, [plan, draft.startDate, draft.weekdays])
  const [selected, setSelected] = useState(0)
  const index = Math.min(selected, plan.days.length - 1)
  const style = VERDICT_STYLE[verdict]
  const dateLabel = (date: string) => longDateLabel(date, i18n.language)
  return (
    <Rise step className="gap-[14px]">
      {eyebrow}
      <LinkedText
        header
        pieces={[
          {
            text: title,
            link: { label: title, step: 'name', hint: t('customPlan.story.editName') },
          },
        ]}
        onEditStep={onEditStep}
        className="text-default font-bold text-[28px] leading-[34px] text-center"
      />
      <PlanSentence
        draft={draft}
        onEditStep={onEditStep}
        values={{
          start: dateLabel(dates[0]),
          end: dateLabel(dates[dates.length - 1]),
          minutes: formatMinutes(average),
          bible: versionLabel,
        }}
      />
      {verdict === 'impossible' ? (
        <Box
          className="rounded-[16px] px-[16px] py-[14px] gap-[12px]"
          style={{
            backgroundColor: colorWithOpacity(resolveThemeColor(theme, style.tint), style.opacity),
          }}
        >
          <Box className="flex-row gap-[8px]">
            <Box className="pt-[3px]">
              <FeatherIcon name={style.icon} size={16} color="quart" />
            </Box>
            <Text className={twMerge('flex-1 text-[15px] leading-[22px]', style.text)}>
              <Text className={twMerge('font-bold', style.text)}>
                {t(`customPlan.verdict.${verdict}`)}
              </Text>{' '}
              {t(`customPlan.verdict.${verdict}Detail`, {
                lightest: formatMinutes(lightest),
                heaviest: formatMinutes(heaviest),
              })}
            </Text>
          </Box>
          {shortest !== undefined && (
            <Box className="flex-row">
              <Button small onPress={() => onUseDays(shortest)}>
                {t('customPlan.useDays', { count: shortest })}
              </Button>
            </Box>
          )}
        </Box>
      ) : (
        <Box
          className="self-center flex-row items-center gap-[6px] rounded-full px-[12px] py-[6px] mt-[10px] mb-[8px]"
          style={{
            backgroundColor: colorWithOpacity(resolveThemeColor(theme, style.tint), style.opacity),
          }}
        >
          <FeatherIcon name={style.icon} size={14} color="default" />
          <Text className={twMerge('text-[13px] font-bold', style.text)}>
            {t(`customPlan.pill.${verdict}`, {
              lightest: formatMinutes(lightest),
              heaviest: formatMinutes(heaviest),
            })}
          </Text>
        </Box>
      )}
      <Rise index={1}>
        <PlanCalendar
          draft={draft}
          estimate={estimate}
          lang={lang}
          dates={dates}
          selected={index}
          onSelect={setSelected}
        />
      </Rise>
      <Rise index={2}>
        <DayCard
          draft={draft}
          estimate={estimate}
          lang={lang}
          date={dates[index]}
          index={index}
          onSelect={setSelected}
        />
      </Rise>
    </Rise>
  )
}
