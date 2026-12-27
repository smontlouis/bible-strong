import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'
import type { CustomPlanRecipe } from '~common/types'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import { useLocalReadingDate } from '~features/daily-reading/useDailyMeditation'
import { getBibleVersionBookIds } from '~helpers/bibleVersions'
import type { RootState } from '~redux/modules/reducer'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import { getPlanDayDate } from '../readingCalendar'
import { draftAnswers, versionName } from './CreatePlanSteps'
import { formatMinutes, longDateLabel, PlanSentence } from './CreatePlanSummary'
import { EVERY_DAY, estimateDraft, recipeDraft } from './customPlanDraft'

const ROWS = [
  'version',
  'books',
  'order',
  'duration',
  'weekdays',
  'split',
  'extras',
  'speed',
] as const

/** A plan composed passage by passage has its list and its days instead of books and an order. */
const COMPOSED_ROWS = [
  'version',
  'passages',
  'spread',
  'duration',
  'weekdays',
  'extras',
  'speed',
] as const

/** Monday first, as the wizard shows the week. */
const WEEK = [1, 2, 3, 4, 5, 6, 0]

/** « lun., mer., ven. »: the reading days when they are no usual set. */
const weekdayNames = (weekdays: readonly number[], language: string) => {
  const format = new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' })
  // 2023-01-01 was a Sunday: day n of the week falls on January n + 1.
  return WEEK.filter(day => weekdays.includes(day))
    .map(day => format.format(new Date(Date.UTC(2023, 0, 1 + day))))
    .join(', ')
}

/**
 * The details of a plan the reader made: who made it, the sentence of the wizard's summary, then
 * each choice on its line.
 */
export const CustomPlanDetails = ({
  planId,
  recipe,
}: {
  planId: string
  recipe: CustomPlanRecipe
}) => {
  const { t, i18n } = useTranslation()
  const language = i18n.language.startsWith('fr') ? 'fr' : 'en'
  const ongoing = useSelector((state: RootState) =>
    state.plan.ongoingPlans.find(item => item.id === planId)
  )
  const defaultVersion = useDefaultBibleVersion()
  const today = useLocalReadingDate()
  const draft = recipeDraft(recipe, {
    startDate: ongoing?.startDate ?? today,
    weekdays: ongoing?.readingWeekdays,
    defaultVersion,
  })
  const estimate = estimateDraft(draft, recipe.lang)
  const canon = getBibleVersionBookIds(draft.version)
  const answers = draftAnswers(draft, canon, language, t)
  const readingWeekdays = draft.weekdays.length === EVERY_DAY.length ? undefined : draft.weekdays
  const lastDay = estimate?.plan.days.length ?? draft.days
  const end = getPlanDayDate(draft.startDate, lastDay, readingWeekdays) ?? draft.startDate
  const rows = draft.composing ? COMPOSED_ROWS : ROWS
  const values: Record<(typeof ROWS | typeof COMPOSED_ROWS)[number], string> = {
    ...answers,
    weekdays:
      answers.weekdays === t('customPlan.weekdays.some')
        ? weekdayNames(draft.weekdays, i18n.language)
        : answers.weekdays,
  }
  return (
    <Box className="gap-[20px]">
      <Text className="text-grey text-[13px] -mt-[12px]">{t('customPlan.details.byYou')}</Text>
      {!!estimate && (
        <PlanSentence
          draft={draft}
          values={{
            start: longDateLabel(draft.startDate, i18n.language),
            end: longDateLabel(end, i18n.language),
            minutes: formatMinutes(estimate.average),
            bible: versionName(draft.version, language),
          }}
        />
      )}
      <Box className="rounded-[16px] bg-surface px-[16px]">
        {rows.map((row, index) => (
          <Box
            key={row}
            accessible
            accessibilityLabel={`${t(`customPlan.steps.${row}`)}, ${values[row]}`}
            className={
              index < rows.length - 1
                ? 'flex-row items-baseline justify-between gap-[16px] py-[12px] border-b border-border'
                : 'flex-row items-baseline justify-between gap-[16px] py-[12px]'
            }
          >
            <Text className="text-grey text-[15px]">{t(`customPlan.steps.${row}`)}</Text>
            <Text className="text-default text-[15px] font-bold flex-1 text-right">
              {values[row]}
            </Text>
          </Box>
        ))}
      </Box>
    </Box>
  )
}
