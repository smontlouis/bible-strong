import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { FeatherIcon } from '~common/ui/Icon'
import SegmentedControl from '~common/ui/SegmentedControl'
import Text from '~common/ui/Text'
import { getBiblePart, getBiblePartColors } from '~themes/bibleBookColors'
import { useTheme } from '~themes/ThemeProvider'
import { FlowText } from '../FlowText'
import {
  ownDaysOf,
  toggleDayStart,
  withSpread,
  type PassageSpread,
  type PlanLine,
} from './composition'
import { ChipLine, ChoiceChip, Rise } from './CreatePlanControls'
import { DaysField, type StepProps } from './CreatePlanSteps'
import { formatMinutes, passageRows, sliceTitle } from './CreatePlanSummary'
import { getGeneratorData, MAX_DAY_MINUTES, minutesOf } from './customPlan'
import { DURATION_PRESETS } from './customPlanDraft'
import { passageLabel } from './passageLabel'
import { rangeWords } from './passages'

const SPREADS: PassageSpread[] = ['each', 'days', 'own']
const FIRST_DAYS = 40
const MORE_DAYS = 100

/** A day as the list shows it: its rows, each with its book for the colour, and its words. */
type DayPreview = {
  rows: { key: string; book: number; name: string; line?: PlanLine }[]
  words: number
}

const DayAction = ({
  icon,
  label,
  onPress,
}: {
  icon: 'corner-left-up' | 'scissors'
  label: string
  onPress: () => void
}) => (
  <Link
    onPress={onPress}
    accessibilityRole="button"
    className="h-[44px] flex-row items-center justify-center gap-[6px]"
  >
    <FeatherIcon name={icon} size={14} color="link" />
    <Text className="text-link font-semibold text-[14px]">{label}</Text>
  </Link>
)

/**
 * « Comment répartir ? »: a passage a day, the list over a number of days, or days the reader
 * cuts, with the days it gives under the choice.
 */
export const SpreadStep = ({ draft, update, estimate }: StepProps) => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en'
  const { words } = getGeneratorData()
  const { composition } = draft
  const { spread } = composition
  const [shown, setShown] = useState(FIRST_DAYS)
  const days: DayPreview[] =
    spread === 'days'
      ? (estimate?.plan.days ?? []).map(({ passages }) => ({
          rows: passageRows(passages).map((row, index) => ({
            key: String(index),
            book: row[0].book,
            name: sliceTitle(row, t),
          })),
          words: passages.reduce((sum, passage) => sum + passage.words, 0),
        }))
      : ownDaysOf(composition).map(day => ({
          rows: day.map(line => ({
            key: String(line.id),
            book: line.book,
            name: passageLabel(line, words, t),
            line,
          })),
          words: day.reduce((sum, line) => sum + rangeWords(words, line), 0),
        }))
  const toggle = (line: PlanLine) => update({ composition: toggleDayStart(composition, line.id) })
  return (
    <Box className="gap-[16px]">
      <Rise index={0}>
        <SegmentedControl
          options={SPREADS.map(value => ({ value, label: t(`customPlan.spread.${value}`) }))}
          value={spread}
          onChange={value => {
            setShown(FIRST_DAYS)
            update({ composition: withSpread(composition, value) })
          }}
        />
      </Rise>
      {spread === 'days' && (
        <>
          <DaysField value={draft.days} onChange={value => update({ days: value })} />
          <ChipLine>
            {DURATION_PRESETS.map(preset => (
              <ChoiceChip
                key={preset}
                label={t(`customPlan.durations.${preset}`)}
                selected={draft.days === preset}
                onPress={() => update({ days: preset })}
              />
            ))}
          </ChipLine>
        </>
      )}
      {!!estimate && (
        <FlowText
          text={t('customPlan.spread.live', {
            days: t('customPlan.daysCount', { count: estimate.plan.days.length }),
            minutes: formatMinutes(estimate.average),
            longest: formatMinutes(estimate.heaviest),
          })}
          size={15}
          tone={estimate.verdict === 'impossible' ? 'quart' : 'default'}
          className="justify-center"
        />
      )}
      <Box className={spread === 'own' ? undefined : 'gap-[8px]'}>
        {days.slice(0, shown).map((day, index) => {
          const minutes = minutesOf(day.words, draft.speed, lang)
          const opening = day.rows[0]?.line
          return (
            <Box key={spread === 'days' ? index : (opening?.id ?? index)}>
              {spread === 'own' && index > 0 && opening && (
                <DayAction
                  icon="corner-left-up"
                  label={t('customPlan.spread.join', { day: index })}
                  onPress={() => toggle(opening)}
                />
              )}
              <Box className="rounded-[16px] border-continuous bg-surface px-[14px] py-[12px] gap-[8px]">
                <Box className="flex-row justify-between gap-[8px]">
                  <Text accessibilityRole="header" className="text-grey font-semibold text-[13px]">
                    {t('readingPlans.day', { day: index + 1 })}
                  </Text>
                  <Text
                    className={twMerge(
                      'text-grey text-[13px]',
                      minutes > MAX_DAY_MINUTES && 'text-quart font-bold'
                    )}
                  >
                    {formatMinutes(minutes)}
                  </Text>
                </Box>
                {day.rows.map((row, position) => (
                  <Box key={row.key} className="gap-[2px]">
                    {spread === 'own' && position > 0 && row.line && (
                      <DayAction
                        icon="scissors"
                        label={t('customPlan.spread.cut')}
                        onPress={() => toggle(row.line!)}
                      />
                    )}
                    <Box className="flex-row items-center gap-[10px]">
                      <Box
                        className="w-[4px] h-[20px] rounded-full"
                        style={{
                          backgroundColor: getBiblePartColors(getBiblePart(row.book), theme).accent,
                        }}
                      />
                      <Text className="flex-1 text-default text-[16px]">{row.name}</Text>
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>
          )
        })}
      </Box>
      {days.length > shown && (
        <Link
          onPress={() => setShown(shown + MORE_DAYS)}
          accessibilityRole="button"
          className="h-[44px] items-center justify-center"
        >
          <Text className="text-link font-semibold text-[15px]">
            {t('customPlan.spread.more', { count: days.length - shown })}
          </Text>
        </Link>
      )}
    </Box>
  )
}
