import { resolveThemeColor } from '~themes/colorValues'
import { NumberFlow } from 'number-flow-react-native'
import type { TFunction } from 'i18next'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Platform, Pressable } from 'react-native'
import { useTranslation } from 'react-i18next'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import Link from '~common/Link'
import Sheet from '~common/ModalSheet'
import { SheetFooter, SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import { twMerge } from '~common/ui/classNames'
import { TextInput } from '~common/ui/InterfaceTextInput'
import Text from '~common/ui/Text'
import { BibleCover } from '~features/bible/BibleCover'
import { getVersionDisplayName } from '~features/bible/versionCatalog'
import { getBook } from '~helpers/bibleBookCatalog'
import { versions } from '~helpers/bibleVersions'
import {
  BIBLE_PARTS,
  getBiblePart,
  getBiblePartColors,
  type BiblePart,
} from '~themes/bibleBookColors'
import { useTheme } from '~themes/ThemeProvider'
import { formatPlanDate } from '../PlanScreen/PlanDayStrip'
import { getPlanDayDate, toCivilDate } from '../readingCalendar'
import { FlowText, useFlowStyle } from '../FlowText'
import { WeekdayPicker } from '../WeekdayPicker'
import { MAX_PLAN_DAYS } from './generator'
import { getGeneratorData, minutesOf, READING_SPEEDS, type ReadingSpeed } from './customPlan'
import {
  booksLabel,
  extrasFor,
  choosableBooks,
  MAX_PLAN_NAME,
  DURATION_PRESETS,
  EVERY_DAY,
  NOT_SUNDAY,
  presetBooks,
  presetOf,
  presetsFor,
  startOwnBooks,
  WEEKDAYS_ONLY,
  type BookPreset,
  type CustomPlanDraft,
  type DraftEstimate,
} from './customPlanDraft'
import { ChipLine, ChipRow, ChoiceChip, OptionRow, Rise } from './CreatePlanControls'
import { rangeWords } from './passages'
import { SpeedSlider } from './SpeedSlider'
import { formatMinutes } from './CreatePlanSummary'
import { FeatherIcon } from '~common/ui/Icon'
import IconTile from '~common/ui/IconTile'

export type StepProps = {
  draft: CustomPlanDraft
  update: (change: Partial<CustomPlanDraft>) => void
  canon: readonly number[]
  today: string
  /** Opens the catalog of versions, kept by the screen outside the scrolling page. */
  openVersions: () => void
  /** The title made from the choices, the plan's name when the reader gives none. */
  generatedTitle: string
  /** Goes on to the next step. */
  next: () => void
  /** The plan the choices make so far, for the steps that show its effect. */
  estimate?: DraftEstimate
}

/** « Bible Segond 1910 », or the code when the catalog no longer knows the version. */
export const versionName = (version: string, lang: 'fr' | 'en') => {
  const known = versions[version]
  return known ? getVersionDisplayName(known, lang) : version
}

export const VersionStep = ({ draft, openVersions }: StepProps) => {
  const { t, i18n } = useTranslation()
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en'
  return (
    <Box className="items-center pt-[8px]">
      <Rise index={0} className="items-center">
        <Link
          onPress={openVersions}
          accessibilityRole="button"
          accessibilityLabel={versionName(draft.version, lang)}
          accessibilityHint={t('customPlan.version.change')}
          className="items-center gap-[16px]"
        >
          <BibleCover version={draft.version} size="large" />
          <Box className="flex-row items-center justify-center gap-[6px] px-[8px]">
            <Text className="text-default font-bold text-[21px] text-center shrink">
              {versionName(draft.version, lang)}
            </Text>
            <FeatherIcon name="chevron-down" size={20} color="link" />
          </Box>
        </Link>
      </Rise>
    </Box>
  )
}

/** The order of the tiles: the Old Testament before the New, as in the Bible. */
const TILE_ORDER: BookPreset[] = ['all', 'old', 'new', 'gospels', 'deutero']

/** The reading time of a set of books, rounded: minutes under an hour, else hours. */
const readingTime = (minutes: number) =>
  minutes < 60 ? `${Math.max(1, Math.round(minutes))} min` : `${Math.round(minutes / 60)} h`

/** The parts of the Bible a set of books holds, each with its share of the books. */
const partShares = (books: readonly number[]) =>
  BIBLE_PARTS.map(part => ({
    part,
    count: books.filter(book => getBiblePart(book) === part).length,
  })).filter(share => share.count > 0)

const PresetTile = ({
  preset,
  books,
  selected,
  index,
  onPress,
}: {
  preset: BookPreset
  books: number[]
  selected: boolean
  index: number
  onPress: () => void
}) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const name = t(`customPlan.presets.${preset}.short`)
  const count = t('customPlan.booksCount', { count: books.length })
  return (
    <Rise index={index} className="flex-1">
      <Link
        onPress={onPress}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={`${name}, ${count}`}
        className={twMerge(
          'h-[132px] justify-between rounded-[18px] border-continuous bg-surface p-[16px] border-2 border-transparent',
          selected && 'border-primary'
        )}
      >
        <Box className="flex-row items-start gap-[8px]">
          <Text className="flex-1 text-default font-bold text-[18px] leading-[22px]">{name}</Text>
          {/* The badge keeps its place unselected, so the name never moves. */}
          <Box
            className={twMerge(
              'w-[22px] h-[22px] rounded-full items-center justify-center',
              selected && 'bg-primary'
            )}
          >
            {selected && <FeatherIcon name="check" size={14} color="white" />}
          </Box>
        </Box>
        <Text className="text-grey text-[14px]">{count}</Text>
        <Box className="flex-row gap-[2px] h-[10px] rounded-full overflow-hidden">
          {partShares(books).map(({ part, count: share }) => (
            <Box
              key={part}
              style={{ flex: share, backgroundColor: getBiblePartColors(part, theme).accent }}
            />
          ))}
        </Box>
      </Link>
    </Rise>
  )
}

export const BooksStep = ({ draft, update, canon, next }: StepProps) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en'
  const preset = draft.ownBooks || draft.composing ? undefined : presetOf(draft.books, canon)
  const ownBooks = !draft.composing && !preset
  const booksSheet = useRef<SheetRef>(null)
  const books = choosableBooks(canon)
  const toggle = (book: number) => {
    const chosen = new Set(draft.books)
    if (chosen.has(book)) chosen.delete(book)
    else chosen.add(book)
    update({ books: books.filter(item => chosen.has(item)) })
  }
  const pickOwnBooks = () => {
    update({ ...startOwnBooks(draft), composing: false })
    booksSheet.current?.present()
  }
  const available = presetsFor(canon)
  const presets = TILE_ORDER.filter(item => available.includes(item))
  // Two tiles a row; an odd last tile takes the whole row.
  const rows: BookPreset[][] = []
  for (let index = 0; index < presets.length; index += 2) rows.push(presets.slice(index, index + 2))
  const words = useMemo(() => {
    const table = getGeneratorData().words
    return draft.books.reduce(
      (sum, book) =>
        sum +
        (table[book] ?? []).reduce(
          (inBook, chapter) => inBook + chapter.reduce((a, verse) => a + verse, 0),
          0
        ),
      0
    )
  }, [draft.books])
  const chosen = draft.books.length
    ? t('customPlan.booksTotal', {
        books: t('customPlan.booksCount', { count: draft.books.length }),
        time: readingTime(minutesOf(words, draft.speed, lang)),
      })
    : t('customPlan.noBooks')
  return (
    <Box className="gap-[10px]">
      {rows.map((row, rowIndex) => (
        <Box key={row.join()} className="flex-row gap-[10px]">
          {row.map((item, column) => (
            <PresetTile
              key={item}
              preset={item}
              books={presetBooks(item, canon)}
              selected={preset === item}
              index={rowIndex * 2 + column}
              onPress={() =>
                update({ books: presetBooks(item, canon), ownBooks: false, composing: false })
              }
            />
          ))}
        </Box>
      ))}
      <Rise index={presets.length}>
        <OptionRow
          icon="align-left"
          title={t('customPlan.myBooks')}
          detail={
            !ownBooks
              ? t('customPlan.myBooksHint')
              : draft.books.length
                ? booksLabel(draft.books, canon, t)
                : t('customPlan.noBooks')
          }
          hint={t('customPlan.byBookDescription')}
          selected={ownBooks}
          checked={ownBooks && draft.books.length > 0}
          onPress={pickOwnBooks}
        />
      </Rise>
      <Rise index={presets.length + 1}>
        <OptionRow
          icon="edit-3"
          title={t('customPlan.compose.entry')}
          detail={
            draft.composition.lines.length
              ? compositionSummary(draft, lang, t)
              : t('customPlan.compose.entryHint')
          }
          selected={draft.composing}
          checked={draft.composing && draft.composition.lines.length > 0}
          onPress={() => {
            update({ composing: true })
            next()
          }}
        />
      </Rise>
      {!draft.composing && (
        <FlowText text={chosen} size={14} tone="grey" className="justify-center px-[2px]" />
      )}
      <Sheet
        ref={booksSheet}
        modalTitle={t('customPlan.myBooks')}
        snapPoints={[1]}
        // The count follows each book picked, and asks for a first one while there is none.
        header={<SheetHeader title={t('customPlan.myBooks')} subTitle={chosen} />}
        footer={props => (
          <SheetFooter {...props}>
            <Button
              fullWidth
              disabled={!draft.books.length}
              onPress={() => booksSheet.current?.dismiss()}
            >
              {t('Valider')}
            </Button>
          </SheetFooter>
        )}
      >
        <SheetScrollView contentContainerStyle={{ padding: 20, gap: 18 }}>
          {BIBLE_PARTS.map(part => {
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
        </SheetScrollView>
      </Sheet>
    </Box>
  )
}

/**
 * The same fourteen books in both orders, coloured by part: grouped by part in the Bible's order,
 * mixed in the order of events.
 */
const ORDER_SAMPLES: Record<CustomPlanDraft['order'], BiblePart[]> = {
  canonical: [
    'pentateuch',
    'pentateuch',
    'history',
    'history',
    'history',
    'poetry',
    'poetry',
    'prophets',
    'prophets',
    'prophets',
    'gospels',
    'letters',
    'letters',
    'revelation',
  ],
  chronological: [
    'pentateuch',
    'poetry',
    'pentateuch',
    'history',
    'prophets',
    'history',
    'poetry',
    'prophets',
    'history',
    'prophets',
    'gospels',
    'letters',
    'revelation',
    'letters',
  ],
}

const OrderTile = ({
  order,
  selected,
  index,
  onPress,
}: {
  order: CustomPlanDraft['order']
  selected: boolean
  index: number
  onPress: () => void
}) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const name = t(`customPlan.order.${order}Short`)
  const description = t(`customPlan.order.${order}Description`)
  return (
    <Rise index={index} className="flex-1">
      <Link
        onPress={onPress}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={`${name}, ${description}`}
        className={twMerge(
          'flex-1 gap-[14px] rounded-[20px] border-continuous bg-surface p-[16px] border-2 border-transparent',
          selected && 'border-primary'
        )}
      >
        <Box className="flex-row flex-wrap gap-[3px] pr-[28px]">
          {ORDER_SAMPLES[order].map((part, position) => (
            <Box
              // The samples are a fixed picture: a book's place is its identity.
              key={position}
              className="w-[18px] h-[24px] rounded-[4px]"
              style={{ backgroundColor: getBiblePartColors(part, theme).accent }}
            />
          ))}
        </Box>
        {selected && (
          <Box className="absolute top-[14px] right-[14px] w-[22px] h-[22px] rounded-full bg-primary items-center justify-center">
            <FeatherIcon name="check" size={14} color="white" />
          </Box>
        )}
        <Box className="mt-auto gap-[6px]">
          <Text
            className="text-default font-bold text-[18px] leading-[22px]"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {name}
          </Text>
          <Text className="text-grey text-[13px] leading-[18px]">{description}</Text>
        </Box>
      </Link>
    </Rise>
  )
}

export const OrderStep = ({ draft, update }: StepProps) => (
  <Box className="flex-row gap-[10px]">
    {(['canonical', 'chronological'] as const).map((order, index) => (
      <OrderTile
        key={order}
        order={order}
        index={index}
        selected={draft.order === order}
        onPress={() => update({ order })}
      />
    ))}
  </Box>
)

const durationLabel = (days: number, t: (key: string, options?: object) => string) => {
  const preset = DURATION_PRESETS.indexOf(days)
  return preset >= 0
    ? t(`customPlan.durations.${days}`)
    : t('customPlan.daysCount', { count: days })
}

const END_DATE = { day: 'numeric', month: 'short', year: 'numeric' } as const

/** « 12 passages · 1 h 05 de lecture ». */
export const compositionSummary = (draft: CustomPlanDraft, lang: 'fr' | 'en', t: TFunction) => {
  const { lines } = draft.composition
  const { words } = getGeneratorData()
  const total = lines.reduce((sum, line) => sum + rangeWords(words, line), 0)
  return t('customPlan.compose.total', {
    passages: t('customPlan.compose.count', { count: lines.length }),
    time: formatMinutes(minutesOf(total, draft.speed, lang)),
  })
}

/**
 * Each choice of a plan in a few words, by step: the wizard lists them beside its steps, and a
 * plan's details under its sentence.
 */
export const draftAnswers = (
  draft: CustomPlanDraft,
  canon: readonly number[],
  lang: 'fr' | 'en',
  t: TFunction
) => ({
  version: versionName(draft.version, lang),
  books: draft.composing ? t('customPlan.compose.title') : booksLabel(draft.books, canon, t),
  passages: t('customPlan.compose.count', { count: draft.composition.lines.length }),
  spread: t(`customPlan.spread.${draft.composition.spread}`),
  order: t(`customPlan.order.${draft.order}`),
  duration: durationLabel(draft.days, t),
  weekdays: weekdaysLabel(draft.weekdays, t),
  split: t(`customPlan.split.${draft.split}`),
  extras:
    [
      draft.dailyPsalm && t('customPlan.extras.psalmShort'),
      draft.dailyProverb && t('customPlan.extras.proverbShort'),
    ]
      .filter(Boolean)
      .join(', ') || t('customPlan.extras.none'),
  speed: t(`customPlan.speed.${draft.speed}`),
  name: draft.name.trim() || t('customPlan.name.auto'),
})

/** A round button beside the number of days; held down, it keeps counting. */
const DayStepper = ({
  direction,
  label,
  onStep,
}: {
  direction: 'less' | 'more'
  label: string
  onStep: () => void
}) => {
  const repeat = useRef<ReturnType<typeof setInterval>>(undefined)
  const stop = () => clearInterval(repeat.current)
  useEffect(() => stop, [])
  return (
    <Pressable
      onPress={onStep}
      onLongPress={() => {
        stop()
        repeat.current = setInterval(onStep, 90)
      }}
      onPressOut={stop}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="w-[52px] h-[52px] rounded-full bg-surface items-center justify-center"
    >
      <FeatherIcon
        name={direction === 'less' ? 'chevron-left' : 'chevron-right'}
        size={24}
        color="primary"
      />
    </Pressable>
  )
}

/** The number of reading days, large between two round buttons; tapped, it is typed. */
export const DaysField = ({
  value,
  onChange,
}: {
  value: number
  onChange: (days: number) => void
}) => {
  const { t } = useTranslation()
  const bigNumber = useFlowStyle({ size: 88, bold: true })
  const theme = useTheme()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(String(value))
  // The held buttons step from the latest number, not the one of the render that started them.
  const days = useRef(value)
  days.current = value
  const setDays = (next: number) => onChange(Math.max(1, Math.min(MAX_PLAN_DAYS, next)))
  // A ready-made duration picked meanwhile closes the field.
  if (editing && text && Number(text) !== value) setEditing(false)
  return (
    <Rise index={0} className="flex-row items-center justify-between">
      <DayStepper
        direction="less"
        label={t('customPlan.fewerDays')}
        onStep={() => setDays(days.current - 1)}
      />
      <Box className="flex-1 items-center">
        {editing ? (
          <TextInput
            value={text}
            autoFocus
            // Empty on opening, the current number shown in its place: typing starts afresh.
            placeholder={String(value)}
            placeholderTextColor={theme.colors.grey}
            keyboardType="number-pad"
            returnKeyType="done"
            maxLength={4}
            onChangeText={typed => {
              const digits = typed.replace(/\D/g, '').slice(0, 4)
              setText(digits)
              if (Number(digits) >= 1) setDays(Number(digits))
            }}
            onBlur={() => setEditing(false)}
            onSubmitEditing={() => setEditing(false)}
            accessibilityLabel={t('customPlan.readingDays')}
            className="text-default font-bold text-[88px] leading-[96px] text-center w-[200px] border-b-2 border-primary"
          />
        ) : (
          <Pressable
            onPress={() => {
              setText('')
              setEditing(true)
            }}
            accessibilityRole="button"
            accessibilityLabel={`${value} ${t('customPlan.readingDays')}`}
            accessibilityHint={t('customPlan.typeDays')}
          >
            <NumberFlow
              value={value}
              format={{ useGrouping: false }}
              style={{ ...bigNumber, letterSpacing: -2, lineHeight: 96 }}
            />
          </Pressable>
        )}
        <Text className="text-grey font-medium text-[17px]">{t('customPlan.readingDays')}</Text>
      </Box>
      <DayStepper
        direction="more"
        label={t('customPlan.moreDays')}
        onStep={() => setDays(days.current + 1)}
      />
    </Rise>
  )
}

export const DurationStep = ({ draft, update, estimate }: StepProps) => {
  const { t, i18n } = useTranslation()
  const end = estimate
    ? getPlanDayDate(draft.startDate, estimate.plan.days.length, draft.weekdays)
    : undefined
  return (
    <Box className="gap-[28px] pt-[12px]">
      <DaysField value={draft.days} onChange={days => update({ days })} />
      {!!estimate && (
        <FlowText
          text={
            estimate.verdict === 'impossible'
              ? t('customPlan.tooLong')
              : t('customPlan.durationLive', {
                  minutes: formatMinutes(estimate.average),
                  end: end ? formatPlanDate(end, i18n.language, END_DATE) : '',
                })
          }
          size={15}
          tone={estimate.verdict === 'impossible' ? 'quart' : 'default'}
          className="justify-center"
        />
      )}
      <Rise index={1} className="flex-row flex-wrap gap-[8px]">
        {DURATION_PRESETS.map(preset => {
          const selected = draft.days === preset
          return (
            <Link
              key={preset}
              onPress={() => update({ days: preset })}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              className={twMerge(
                'w-[31.5%] grow h-[60px] rounded-[16px] border-continuous items-center justify-center bg-surface',
                selected && 'bg-primary'
              )}
            >
              <Text
                className={twMerge(
                  'text-default font-semibold text-[16px]',
                  selected && 'text-white'
                )}
              >
                {t(`customPlan.durations.${preset}`)}
              </Text>
              <Text className={twMerge('text-grey text-[12px]', selected && 'text-white/80')}>
                {t('customPlan.daysCount', { count: preset })}
              </Text>
            </Link>
          )
        })}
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

const weekdaysLabel = (weekdays: readonly number[], t: (key: string) => string) => {
  const same = (list: number[]) =>
    list.length === weekdays.length && list.every(day => weekdays.includes(day))
  if (same(EVERY_DAY)) return t('customPlan.weekdays.every')
  if (same(WEEKDAYS_ONLY)) return t('customPlan.weekdays.weekdays')
  if (same(NOT_SUNDAY)) return t('customPlan.weekdays.notSunday')
  return t('customPlan.weekdays.some')
}

export const WeekdaysStep = ({ draft, update, today }: StepProps) => {
  const { t, i18n } = useTranslation()
  const starts = [
    { key: 'today', date: today },
    { key: 'tomorrow', date: addDays(today, 1) },
    { key: 'nextMonday', date: nextWeekday(today, 1) },
    // On a Sunday, tomorrow is next Monday: one chip is enough.
  ].filter((start, index, all) => all.findIndex(item => item.date === start.date) === index)
  return (
    <Box className="gap-[18px]">
      <Rise index={0}>
        <WeekdayPicker value={draft.weekdays} onChange={weekdays => update({ weekdays })} />
      </Rise>
      {/* The usual rhythms, on one line that scrolls past the edges of the page. */}
      <ChipLine>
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
      </ChipLine>
      <Box className="gap-[12px] pt-[10px]">
        <Text className="text-default font-bold text-[19px]">{t('customPlan.firstDay')}</Text>
        <ChipLine>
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
        </ChipLine>
      </Box>
    </Box>
  )
}

/** How each way of cutting looks: four days as bars, even, a little uneven, or free. */
const SPLIT_BARS: Record<CustomPlanDraft['split'], number[]> = {
  length: [80, 80, 80, 80],
  chapters: [70, 90, 61, 83],
  sections: [56, 96, 77, 72],
}

const SplitTile = ({
  split,
  selected,
  index,
  onPress,
}: {
  split: CustomPlanDraft['split']
  selected: boolean
  index: number
  onPress: () => void
}) => {
  const { t } = useTranslation()
  const name = t(`customPlan.split.${split}`)
  return (
    <Rise index={index} className="flex-1">
      <Link
        onPress={onPress}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={name}
        className={twMerge(
          'h-[132px] justify-between rounded-[18px] border-continuous bg-surface px-[12px] py-[14px] border-2 border-transparent',
          selected && 'border-primary'
        )}
      >
        <Box className="gap-[4px]">
          {SPLIT_BARS[split].map((width, bar) => (
            <Box
              key={bar}
              className={twMerge('h-[8px] rounded-[3px] bg-border', selected && 'bg-primary')}
              style={{ width: `${width}%`, opacity: selected && bar % 2 ? 0.55 : 1 }}
            />
          ))}
        </Box>
        <Text className="text-default font-bold text-[15px] leading-[18px]">{name}</Text>
      </Link>
    </Rise>
  )
}

export const SplitStep = ({ draft, update }: StepProps) => {
  const { t } = useTranslation()
  return (
    <Box className="gap-[16px]">
      <Box className="flex-row gap-[8px]">
        {(['length', 'chapters', 'sections'] as const).map((split, index) => (
          <SplitTile
            key={split}
            split={split}
            index={index}
            selected={draft.split === split}
            onPress={() => update({ split })}
          />
        ))}
      </Box>
      <Text className="text-default text-[15px] leading-[21px] text-center px-[8px]">
        {t(`customPlan.split.${draft.split}Description`)}
      </Text>
    </Box>
  )
}

const ExtraTile = ({
  extra,
  code,
  tint,
  selected,
  index,
  onPress,
}: {
  extra: 'psalm' | 'proverb'
  code: string
  tint: string
  selected: boolean
  index: number
  onPress: () => void
}) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const title = t(`customPlan.extras.${extra}`)
  return (
    <Rise index={index} className="flex-1">
      <Link
        onPress={onPress}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={title}
        className={twMerge(
          // A fixed height: both tiles stand level, their titles on the same line.
          'h-[190px] rounded-[20px] border-continuous bg-surface p-[16px] border-2 border-transparent',
          selected && 'border-primary'
        )}
      >
        <Box className="flex-row items-start justify-between">
          <IconTile tint={tint} size={40} className="rounded-[12px]">
            <Text
              className="font-bold text-[15px]"
              style={{ color: resolveThemeColor(theme, tint) }}
            >
              {code}
            </Text>
          </IconTile>
          <Box
            className={twMerge(
              'w-[24px] h-[24px] rounded-[8px] border-2 border-border items-center justify-center',
              selected && 'bg-primary border-primary'
            )}
          >
            {selected && <FeatherIcon name="check" size={14} color="white" />}
          </Box>
        </Box>
        <Box className="mt-auto gap-[6px]">
          <Text className="text-default font-bold text-[20px] leading-[23px]">{title}</Text>
          <Text className="text-grey text-[13px] leading-[18px] min-h-[36px]">
            {t(`customPlan.extras.${extra}Description`)}
          </Text>
        </Box>
      </Link>
    </Rise>
  )
}

export const ExtrasStep = ({ draft, update, canon }: StepProps) => {
  const theme = useTheme()
  const extras = extrasFor(canon)
  return (
    <Box className="flex-row gap-[10px]">
      {extras.includes('psalm') && (
        <ExtraTile
          extra="psalm"
          code="Ps"
          // The colour of the poetic books, as the psalms take in the plan's calendar.
          tint={getBiblePartColors('poetry', theme).accent}
          index={extras.indexOf('psalm')}
          selected={draft.dailyPsalm}
          onPress={() => update({ dailyPsalm: !draft.dailyPsalm })}
        />
      )}
      {extras.includes('proverb') && (
        <ExtraTile
          extra="proverb"
          code="Pr"
          tint="success"
          index={extras.indexOf('proverb')}
          selected={draft.dailyProverb}
          onPress={() => update({ dailyProverb: !draft.dailyProverb })}
        />
      )}
    </Box>
  )
}

const SPEEDS = Object.keys(READING_SPEEDS) as ReadingSpeed[]
/**
 * The speed on a track of three stops, the minutes a day in a bubble over the thumb; below, the
 * words a minute and what the speed suits, changing with it.
 */
export const SpeedStep = ({ draft, update, estimate }: StepProps) => {
  const { t } = useTranslation()
  const reducedMotion = useReducedMotion()
  const minutes = useFlowStyle({ size: 30, bold: true, tone: 'reverse' })
  return (
    <Box className="gap-[18px] pt-[12px]">
      <Rise index={0}>
        <SpeedSlider
          label={t('customPlan.speedLabel')}
          stops={SPEEDS.map(speed => t(`customPlan.speed.${speed}`))}
          index={SPEEDS.indexOf(draft.speed)}
          onChange={index => update({ speed: SPEEDS[index] })}
          bubble={
            !!estimate && (
              <>
                <NumberFlow
                  value={Math.max(1, Math.round(estimate.average))}
                  format={{ useGrouping: false }}
                  style={{ ...minutes, lineHeight: 36 }}
                />
                <Text className="text-reverse font-bold text-[13px] mb-[9px]">
                  {t('customPlan.speed.perDayShort')}
                </Text>
              </>
            )
          }
        />
      </Rise>
      <Rise index={1} className="items-center gap-[6px]">
        <FlowText
          text={t('customPlan.speed.wpm', { count: READING_SPEEDS[draft.speed] })}
          size={15}
          bold
          className="justify-center"
        />
        <Animated.View
          key={draft.speed}
          style={
            reducedMotion
              ? undefined
              : {
                  animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
                  animationDuration: 360,
                }
          }
        >
          <Text className="text-grey text-[15px] text-center">
            {t(`customPlan.speed.${draft.speed}Description`)}
          </Text>
        </Animated.View>
      </Rise>
    </Box>
  )
}

export const NameStep = ({ draft, update, generatedTitle, next }: StepProps) => {
  const { t } = useTranslation()
  const theme = useTheme()
  return (
    <Rise index={0}>
      <TextInput
        value={draft.name}
        onChangeText={name => update({ name })}
        placeholder={generatedTitle}
        placeholderTextColor={theme.colors.grey}
        maxLength={MAX_PLAN_NAME}
        autoFocus={Platform.OS === 'web'}
        returnKeyType="next"
        onSubmitEditing={next}
        accessibilityLabel={t('customPlan.name.label')}
        accessibilityHint={t('customPlan.name.hint')}
        className="text-default text-[18px] text-center bg-surface rounded-[16px] px-[16px] py-[14px] border border-border"
      />
    </Rise>
  )
}
