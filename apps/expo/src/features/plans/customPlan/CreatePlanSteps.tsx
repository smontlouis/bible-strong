import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { TextInput } from '~common/ui/InterfaceTextInput'
import Text from '~common/ui/Text'
import { getBook } from '~helpers/bibleBookCatalog'
import { getBiblePart, getBiblePartColors, type BiblePart } from '~themes/bibleBookColors'
import { useTheme } from '~themes/ThemeProvider'
import { formatPlanDate } from '../PlanScreen/PlanDayStrip'
import { toCivilDate } from '../readingCalendar'
import { MAX_PLAN_DAYS } from './generator'
import { READING_SPEEDS, type ReadingSpeed } from './customPlan'
import {
  canReadInParallel,
  choosableBooks,
  DURATION_PRESETS,
  EVERY_DAY,
  NOT_SUNDAY,
  presetBooks,
  presetOf,
  presetsFor,
  WEEKDAYS_ONLY,
  type BookPreset,
  type CustomPlanDraft,
} from './customPlanDraft'
import { ChipRow, ChoiceChip, OptionCard, Rise } from './CreatePlanControls'

export type StepProps = {
  draft: CustomPlanDraft
  update: (change: Partial<CustomPlanDraft>) => void
  canon: readonly number[]
  today: string
}

const PRESET_ICONS: Record<BookPreset, { icon: string; tint: string }> = {
  all: { icon: 'book-open', tint: 'primary' },
  new: { icon: 'plus', tint: 'quart' },
  old: { icon: 'archive', tint: 'secondary' },
  gospels: { icon: 'feather', tint: 'primary' },
  wisdom: { icon: 'music', tint: 'tertiary' },
  deutero: { icon: 'bookmark', tint: 'quart' },
}

const PARTS: BiblePart[] = [
  'pentateuch',
  'history',
  'poetry',
  'prophets',
  'gospels',
  'letters',
  'revelation',
]

export const BooksStep = ({ draft, update, canon }: StepProps) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const preset = presetOf(draft.books, canon)
  const [showBooks, setShowBooks] = useState(!preset)
  const books = choosableBooks(canon)
  const toggle = (book: number) => {
    const chosen = new Set(draft.books)
    if (chosen.has(book)) chosen.delete(book)
    else chosen.add(book)
    update({ books: books.filter(item => chosen.has(item)) })
  }
  return (
    <Box className="gap-[10px]">
      {presetsFor(canon).map((item, index) => (
        <OptionCard
          key={item}
          index={index}
          icon={PRESET_ICONS[item].icon}
          tint={PRESET_ICONS[item].tint}
          title={t(`customPlan.presets.${item}.name`)}
          description={t(`customPlan.presets.${item}.description`, {
            count: presetBooks(item, canon).length,
          })}
          selected={preset === item}
          onPress={() => update({ books: presetBooks(item, canon) })}
        />
      ))}
      <Link
        onPress={() => setShowBooks(!showBooks)}
        accessibilityRole="button"
        accessibilityState={{ expanded: showBooks }}
        className="py-[10px]"
      >
        <Text className="text-link font-bold text-[15px]">
          {t(showBooks ? 'customPlan.hideBooks' : 'customPlan.chooseBooks')}
        </Text>
      </Link>
      {showBooks && (
        <Rise className="gap-[18px]">
          {PARTS.map(part => {
            const inPart = books.filter(book => getBiblePart(book) === part)
            if (!inPart.length) return null
            const colors = getBiblePartColors(part, theme)
            return (
              <Box key={part} className="gap-[8px]">
                <Text className="text-grey text-[13px]">{t(`customPlan.parts.${part}`)}</Text>
                <ChipRow>
                  {inPart.map(book => {
                    const name = getBook(book)?.Nom
                    return (
                      <ChoiceChip
                        key={book}
                        label={name ? t(name) : String(book)}
                        selected={draft.books.includes(book)}
                        tint={colors}
                        onPress={() => toggle(book)}
                      />
                    )
                  })}
                </ChipRow>
              </Box>
            )
          })}
          {!draft.books.length && (
            <Text className="text-quart text-[14px]">{t('customPlan.noBooks')}</Text>
          )}
        </Rise>
      )}
    </Box>
  )
}

export const OrderStep = ({ draft, update }: StepProps) => {
  const { t } = useTranslation()
  return (
    <Box className="gap-[10px]">
      <OptionCard
        index={0}
        icon="list"
        title={t('customPlan.order.canonical')}
        description={t('customPlan.order.canonicalDescription')}
        selected={draft.order === 'canonical'}
        onPress={() => update({ order: 'canonical' })}
      />
      <OptionCard
        index={1}
        icon="clock"
        tint="secondary"
        title={t('customPlan.order.chronological')}
        description={t('customPlan.order.chronologicalDescription')}
        selected={draft.order === 'chronological'}
        onPress={() => update({ order: 'chronological' })}
      />
    </Box>
  )
}

export const durationLabel = (days: number, t: (key: string, options?: object) => string) => {
  const preset = DURATION_PRESETS.indexOf(days)
  return preset >= 0
    ? t(`customPlan.durations.${days}`)
    : t('customPlan.daysCount', { count: days })
}

export const DurationStep = ({ draft, update }: StepProps) => {
  const { t } = useTranslation()
  const [text, setText] = useState(String(draft.days))
  const shown = Number(text) === draft.days ? text : String(draft.days)
  return (
    <Box className="gap-[16px]">
      <ChipRow>
        {DURATION_PRESETS.map(days => (
          <ChoiceChip
            key={days}
            label={t(`customPlan.durations.${days}`)}
            selected={draft.days === days}
            onPress={() => {
              setText(String(days))
              update({ days })
            }}
          />
        ))}
      </ChipRow>
      <Rise
        index={1}
        className="flex-row items-center gap-[12px] bg-surface rounded-[16px] px-[16px] py-[12px]"
      >
        <TextInput
          value={shown}
          onChangeText={value => {
            const digits = value.replace(/\D/g, '').slice(0, 4)
            setText(digits)
            const days = Number(digits)
            if (days >= 1) update({ days: Math.min(MAX_PLAN_DAYS, days) })
          }}
          keyboardType="number-pad"
          accessibilityLabel={t('customPlan.readingDays')}
          className="text-default text-[22px] font-bold w-[110px] px-[12px] py-[8px] rounded-[12px] border border-border"
        />
        <Text className="text-grey text-[16px] flex-1">{t('customPlan.readingDays')}</Text>
      </Rise>
    </Box>
  )
}

const nextWeekday = (today: string, weekday: number) => {
  const date = new Date(`${today}T12:00:00`)
  const ahead = (weekday - date.getDay() + 7) % 7 || 7
  date.setDate(date.getDate() + ahead)
  return toCivilDate(date)
}
const addDays = (today: string, days: number) => {
  const date = new Date(`${today}T12:00:00`)
  date.setDate(date.getDate() + days)
  return toCivilDate(date)
}

export const weekdaysLabel = (weekdays: readonly number[], t: (key: string) => string) => {
  const same = (list: number[]) =>
    list.length === weekdays.length && list.every(day => weekdays.includes(day))
  if (same(EVERY_DAY)) return t('customPlan.weekdays.every')
  if (same(WEEKDAYS_ONLY)) return t('customPlan.weekdays.weekdays')
  if (same(NOT_SUNDAY)) return t('customPlan.weekdays.notSunday')
  return t('customPlan.weekdays.some')
}

export const WeekdaysStep = ({ draft, update, today }: StepProps) => {
  const { t, i18n } = useTranslation()
  // Monday first in French, Sunday first in English.
  const order = i18n.language.startsWith('en') ? EVERY_DAY : [1, 2, 3, 4, 5, 6, 0]
  const toggle = (day: number) =>
    update({
      weekdays: draft.weekdays.includes(day)
        ? draft.weekdays.filter(item => item !== day)
        : [...draft.weekdays, day].sort(),
    })
  const starts = [
    { key: 'today', date: today },
    { key: 'tomorrow', date: addDays(today, 1) },
    { key: 'nextMonday', date: nextWeekday(today, 1) },
  ]
  return (
    <Box className="gap-[18px]">
      <Box className="flex-row justify-between gap-[6px]">
        {order.map((day, index) => {
          // 4 January 2026 is a Sunday.
          const date = `2026-01-${String(4 + day).padStart(2, '0')}`
          const selected = draft.weekdays.includes(day)
          return (
            <Rise key={day} index={index}>
              <Link
                onPress={() => toggle(day)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={formatPlanDate(date, i18n.language, { weekday: 'long' })}
                className={twMerge(
                  'w-[42px] h-[42px] rounded-full items-center justify-center bg-surface',
                  selected && 'bg-primary'
                )}
              >
                <Text
                  className={twMerge(
                    'font-bold text-[15px] text-default',
                    selected && 'text-white'
                  )}
                >
                  {formatPlanDate(date, i18n.language, { weekday: 'narrow' })}
                </Text>
              </Link>
            </Rise>
          )
        })}
      </Box>
      <ChipRow>
        {(
          [
            ['every', EVERY_DAY],
            ['weekdays', WEEKDAYS_ONLY],
            ['notSunday', NOT_SUNDAY],
          ] as const
        ).map(([key, days]) => (
          <ChoiceChip
            key={key}
            label={t(`customPlan.weekdays.${key}`)}
            selected={weekdaysLabel(draft.weekdays, t) === t(`customPlan.weekdays.${key}`)}
            onPress={() => update({ weekdays: [...days] })}
          />
        ))}
      </ChipRow>
      {!draft.weekdays.length && (
        <Text className="text-quart text-[14px]">{t('customPlan.noWeekdays')}</Text>
      )}
      <Box className="gap-[8px]">
        <Text className="text-grey text-[13px]">{t('customPlan.firstDay')}</Text>
        <ChipRow>
          {starts.map(start => (
            <ChoiceChip
              key={start.key}
              label={`${t(`customPlan.start.${start.key}`)} · ${formatPlanDate(
                start.date,
                i18n.language,
                { day: 'numeric', month: 'short' }
              )}`}
              selected={draft.startDate === start.date}
              onPress={() => update({ startDate: start.date })}
            />
          ))}
        </ChipRow>
      </Box>
    </Box>
  )
}

export const SplitStep = ({ draft, update }: StepProps) => {
  const { t } = useTranslation()
  return (
    <Box className="gap-[10px]">
      {(
        [
          ['length', 'align-left', 'primary'],
          ['chapters', 'hash', 'secondary'],
          ['sections', 'layers', 'tertiary'],
        ] as const
      ).map(([split, icon, tint], index) => (
        <OptionCard
          key={split}
          index={index}
          icon={icon}
          tint={tint}
          title={t(`customPlan.split.${split}`)}
          description={t(`customPlan.split.${split}Description`)}
          selected={draft.split === split}
          onPress={() => update({ split })}
        />
      ))}
    </Box>
  )
}

export const ExtrasStep = ({ draft, update }: StepProps) => {
  const { t } = useTranslation()
  const parallel = canReadInParallel(draft.books)
  return (
    <Box className="gap-[10px]">
      <OptionCard
        index={0}
        multiple
        icon="music"
        tint="tertiary"
        title={t('customPlan.extras.psalm')}
        description={t('customPlan.extras.psalmDescription')}
        selected={draft.dailyPsalm}
        onPress={() => update({ dailyPsalm: !draft.dailyPsalm })}
      />
      <OptionCard
        index={1}
        multiple
        icon="sun"
        tint="secondary"
        title={t('customPlan.extras.proverb')}
        description={t('customPlan.extras.proverbDescription')}
        selected={draft.dailyProverb}
        onPress={() => update({ dailyProverb: !draft.dailyProverb })}
      />
      <OptionCard
        index={2}
        multiple
        icon="columns"
        title={t('customPlan.extras.parallel')}
        description={t(
          parallel ? 'customPlan.extras.parallelDescription' : 'customPlan.extras.parallelNeeds'
        )}
        selected={draft.parallel && parallel}
        disabled={!parallel}
        onPress={() => update({ parallel: !draft.parallel })}
      />
    </Box>
  )
}

const SPEED_ICONS: Record<ReadingSpeed, { icon: string; tint: string }> = {
  slow: { icon: 'coffee', tint: 'tertiary' },
  medium: { icon: 'book-open', tint: 'primary' },
  fast: { icon: 'zap', tint: 'secondary' },
}

export const SpeedStep = ({ draft, update }: StepProps) => {
  const { t } = useTranslation()
  return (
    <Box className="gap-[10px]">
      {(Object.keys(READING_SPEEDS) as ReadingSpeed[]).map((speed, index) => (
        <OptionCard
          key={speed}
          index={index}
          icon={SPEED_ICONS[speed].icon}
          tint={SPEED_ICONS[speed].tint}
          title={t(`customPlan.speed.${speed}`)}
          description={t(`customPlan.speed.${speed}Description`, {
            count: READING_SPEEDS[speed],
          })}
          selected={draft.speed === speed}
          onPress={() => update({ speed })}
        />
      ))}
    </Box>
  )
}
