import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Platform, ScrollView } from 'react-native'
import Animated from 'react-native-reanimated'
import { useDispatch } from 'react-redux'
import Header from '~common/Header'
import Link from '~common/Link'
import Sheet from '~common/ModalSheet'
import { SheetView, type SheetRef } from '~common/sheet'
import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import { twMerge } from '~common/ui/classNames'
import Container from '~common/ui/Container'
import { FeatherIcon } from '~common/ui/Icon'
import SheetWell from '~common/ui/SheetWell'
import Text from '~common/ui/Text'
import { useLocalReadingDate } from '~features/daily-reading/useDailyMeditation'
import { getBookIdsForCanon } from '~helpers/bibleBookCatalog'
import { getBibleVersionCanonId } from '~helpers/bibleVersions'
import { toast } from '~helpers/toast'
import { addCustomPlan } from '~redux/modules/plan'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import { buildCustomPlan } from './customPlan'
import {
  booksLabel,
  defaultDraft,
  draftRecipe,
  draftTitle,
  estimateDraft,
  shortestPossibleDays,
  type CustomPlanDraft,
} from './customPlanDraft'
import { newCustomPlanId } from './customPlanId'
import { Rise, StepHeading } from './CreatePlanControls'
import {
  BooksStep,
  DurationStep,
  durationLabel,
  ExtrasStep,
  OrderStep,
  SpeedStep,
  SplitStep,
  WeekdaysStep,
  weekdaysLabel,
  type StepProps,
} from './CreatePlanSteps'
import { CreatePlanSummary, formatMinutes } from './CreatePlanSummary'

type StepId = 'books' | 'order' | 'duration' | 'weekdays' | 'split' | 'extras' | 'speed'

const STEPS: { id: StepId; Content: (props: StepProps) => React.ReactNode }[] = [
  { id: 'books', Content: BooksStep },
  { id: 'order', Content: OrderStep },
  { id: 'duration', Content: DurationStep },
  { id: 'weekdays', Content: WeekdaysStep },
  { id: 'split', Content: SplitStep },
  { id: 'extras', Content: ExtrasStep },
  { id: 'speed', Content: SpeedStep },
]
const SUMMARY = STEPS.length
const TOTAL = STEPS.length + 1
/** The moment « Nous préparons votre plan » stays on screen. */
const PREPARING_MS = 1300
/** From this width, on the Web, the steps stay listed beside the question. */
const RAIL_MIN_WIDTH = 860
const MAX_CONTENT_WIDTH = 640

/**
 * « Créer mon plan »: one question a page, then a short preparation and the summary of the plan,
 * with its first day, its pace and its minutes, before the reader creates it.
 */
const CreatePlanScreen = () => {
  const { t, i18n } = useTranslation()
  const router = useRouter()
  const dispatch = useDispatch()
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en'
  const version = useDefaultBibleVersion()
  const canon = getBookIdsForCanon(getBibleVersionCanonId(version))
  const today = useLocalReadingDate()
  const [draft, setDraft] = useState<CustomPlanDraft>(() => defaultDraft(canon, today))
  const [step, setStep] = useState(0)
  const [visited, setVisited] = useState(0)
  const [preparing, setPreparing] = useState(false)
  const [width, setWidth] = useState(0)
  const stepsSheet = useRef<SheetRef>(null)
  const scroll = useRef<ScrollView>(null)
  const rail = Platform.OS === 'web' && width >= RAIL_MIN_WIDTH
  const estimate = estimateDraft(draft, lang)
  const onSummary = step === SUMMARY
  const shortest =
    onSummary && estimate?.verdict === 'impossible' ? shortestPossibleDays(draft, lang) : undefined
  const title = draftTitle(draft, canon, estimate?.plan.days.length ?? draft.days, t)

  useEffect(() => {
    if (!preparing) return
    const timer = setTimeout(() => setPreparing(false), PREPARING_MS)
    return () => clearTimeout(timer)
  }, [preparing])

  const update = (change: Partial<CustomPlanDraft>) =>
    setDraft(current => ({ ...current, ...change }))

  const goTo = (next: number) => {
    stepsSheet.current?.dismiss()
    setStep(next)
    setVisited(current => Math.max(current, next))
    if (next === SUMMARY && step !== SUMMARY) setPreparing(true)
    scroll.current?.scrollTo({ y: 0, animated: false })
  }

  const canContinue =
    STEPS[step]?.id === 'books'
      ? draft.books.length > 0
      : STEPS[step]?.id === 'weekdays'
        ? draft.weekdays.length > 0
        : true

  const create = () => {
    if (!estimate || estimate.verdict === 'impossible') return
    const id = newCustomPlanId()
    const plan = buildCustomPlan(id, draftRecipe(draft, lang, title))
    dispatch(
      addCustomPlan({
        plan,
        startDate: draft.startDate,
        readingWeekdays: draft.weekdays.length === 7 ? undefined : draft.weekdays,
      })
    )
    toast.success(t('customPlan.created'))
    router.replace({ pathname: '/plan', params: { planId: id } })
  }

  const answers: Record<StepId, string> = {
    books: booksLabel(draft.books, canon, t),
    order: t(`customPlan.order.${draft.order}`),
    duration: durationLabel(draft.days, t),
    weekdays: weekdaysLabel(draft.weekdays, t),
    split: t(`customPlan.split.${draft.split}`),
    extras:
      [
        draft.dailyPsalm && t('customPlan.extras.psalmShort'),
        draft.dailyProverb && t('customPlan.extras.proverbShort'),
        draft.parallel && t('customPlan.extras.parallelShort'),
      ]
        .filter(Boolean)
        .join(', ') || t('customPlan.extras.none'),
    speed: t(`customPlan.speed.${draft.speed}`),
  }
  const stepName = (index: number) =>
    index === SUMMARY ? t('customPlan.summary') : t(`customPlan.steps.${STEPS[index].id}`)

  const stepList = (
    <Box className="gap-[2px]">
      {[...STEPS.map((_, index) => index), SUMMARY].map(index => {
        const current = index === step
        const reachable = index <= visited
        const done = reachable && !current && index < SUMMARY
        return (
          <Link
            key={index}
            onPress={reachable && !current ? () => goTo(index) : undefined}
            accessibilityRole="button"
            accessibilityState={{ disabled: !reachable, selected: current }}
            className={twMerge(
              'flex-row items-center gap-[12px] rounded-[12px] px-[10px] py-[9px]',
              current && 'bg-surface'
            )}
          >
            <Box
              className={twMerge(
                'w-[28px] h-[28px] rounded-full items-center justify-center bg-surface',
                done && 'bg-light-primary',
                current && 'bg-primary'
              )}
            >
              {done ? (
                <FeatherIcon name="check" size={14} color="link" />
              ) : (
                <Text
                  className={twMerge('text-[13px] font-bold text-grey', current && 'text-white')}
                >
                  {index + 1}
                </Text>
              )}
            </Box>
            <Box className={twMerge('flex-1', !reachable && 'opacity-50')}>
              <Text className="text-default font-bold text-[15px]">{stepName(index)}</Text>
              <Text className="text-grey text-[13px]" numberOfLines={1}>
                {index === SUMMARY ? t('customPlan.yourPlan') : answers[STEPS[index].id]}
              </Text>
            </Box>
          </Link>
        )
      })}
    </Box>
  )

  const Step = STEPS[step]?.Content
  const stage = (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        width: '100%',
        maxWidth: MAX_CONTENT_WIDTH,
        alignSelf: 'center',
        paddingHorizontal: 20,
        paddingTop: 24,
        paddingBottom: 40,
      }}
    >
      {Step ? (
        <Rise key={step} step>
          <StepHeading
            eyebrow={t('customPlan.stepOf', { step: step + 1, total: TOTAL, name: stepName(step) })}
            title={t(`customPlan.questions.${STEPS[step].id}`)}
            lead={t(`customPlan.leads.${STEPS[step].id}`)}
          />
          <Step draft={draft} update={update} canon={canon} today={today} />
        </Rise>
      ) : preparing || !estimate ? (
        <Rise key="preparing" step className="items-center gap-[16px] pt-[80px]">
          <ActivityIndicator size="large" />
          <Text className="text-default font-bold text-[22px] text-center">
            {t('customPlan.preparing')}
          </Text>
          <Text className="text-grey text-[15px] text-center">
            {estimate
              ? t('customPlan.preparingDetail', { count: estimate.plan.days.length })
              : t('customPlan.noBooks')}
          </Text>
        </Rise>
      ) : (
        <CreatePlanSummary
          draft={draft}
          estimate={estimate}
          lang={lang}
          title={title}
          shortest={shortest}
          onUseDays={days => update({ days })}
        />
      )}
    </ScrollView>
  )

  const live =
    estimate && step > 0 && !onSummary ? (
      <Box className="flex-1">
        <Text className="text-default text-[13px]" numberOfLines={1}>
          {t('customPlan.perDay', { minutes: formatMinutes(estimate.average) })}
        </Text>
        <Text
          className={twMerge(
            'text-grey text-[12px]',
            estimate.verdict === 'impossible' && 'text-quart'
          )}
          numberOfLines={1}
        >
          {estimate.verdict === 'impossible'
            ? t('customPlan.tooLong')
            : t('customPlan.upTo', { minutes: formatMinutes(estimate.heaviest) })}
        </Text>
      </Box>
    ) : (
      <Box className="flex-1" />
    )

  return (
    <Container className="bg-canvas" reserveBottom>
      <Header hasBackButton title={t('customPlan.screenTitle')} />
      <Box className="flex-1" onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {!rail && (
          <Box className="items-center pb-[6px]">
            <Link
              onPress={() => stepsSheet.current?.present()}
              accessibilityRole="button"
              accessibilityHint={t('customPlan.allSteps')}
              className="flex-row items-center gap-[6px] rounded-full bg-surface px-[14px] py-[7px]"
            >
              <Text className="text-default font-bold text-[14px]">
                {t('customPlan.stepShort', { step: step + 1, total: TOTAL })}
              </Text>
              <FeatherIcon name="chevron-down" size={16} color="grey" />
            </Link>
          </Box>
        )}
        <Box className="h-[3px] bg-light-primary">
          <Animated.View
            className="h-full bg-primary"
            style={{
              width: `${((step + 1) / TOTAL) * 100}%`,
              transitionProperty: 'width',
              transitionDuration: 300,
            }}
          />
        </Box>
        <Box className="flex-1 flex-row">
          {rail && (
            <Box className="w-[280px] px-[16px] pt-[20px] border-r border-separator">
              <Text className="text-grey text-[13px] px-[10px] pb-[8px]">
                {t('customPlan.screenTitle')}
              </Text>
              {stepList}
            </Box>
          )}
          <Box className="flex-1">{stage}</Box>
        </Box>
        <Box className="border-t border-separator bg-canvas">
          <Box
            className="flex-row items-center gap-[12px] px-[20px] py-[12px] w-full self-center"
            style={{ maxWidth: MAX_CONTENT_WIDTH + 40 }}
          >
            {step > 0 ? (
              <Button reverse small onPress={() => goTo(step - 1)}>
                {t('customPlan.back')}
              </Button>
            ) : null}
            {live}
            {onSummary ? (
              <Button
                onPress={create}
                disabled={preparing || !estimate || estimate.verdict === 'impossible'}
              >
                {t('customPlan.create')}
              </Button>
            ) : (
              <Button onPress={() => goTo(step + 1)} disabled={!canContinue}>
                {step === SUMMARY - 1 ? t('customPlan.seePlan') : t('customPlan.continue')}
              </Button>
            )}
          </Box>
        </Box>
      </Box>
      {!rail && (
        <Sheet ref={stepsSheet} modalTitle={t('customPlan.allSteps')}>
          <SheetView className="p-[20px]">
            <SheetWell className="p-[6px]">{stepList}</SheetWell>
          </SheetView>
        </Sheet>
      )}
    </Container>
  )
}

export default CreatePlanScreen
