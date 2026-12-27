import { useRouter } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Platform, ScrollView } from 'react-native'
import { useDispatch } from 'react-redux'
import Header from '~common/Header'
import Link from '~common/Link'
import Sheet from '~common/ModalSheet'
import { SheetView, type SheetRef } from '~common/sheet'
import Box from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import Container from '~common/ui/Container'
import { FeatherIcon } from '~common/ui/Icon'
import SheetWell from '~common/ui/SheetWell'
import Text from '~common/ui/Text'
import { useLocalReadingDate } from '~features/daily-reading/useDailyMeditation'
import BibleDefaultSelectorSheet from '~features/settings/BibleDefaultSelectorSheet'
import { getBibleVersionBookIds } from '~helpers/bibleVersions'
import { toast } from '~helpers/toast'
import { addCustomPlan } from '~redux/modules/plan'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import { buildCustomPlan } from './customPlan'
import {
  defaultDraft,
  draftInVersion,
  draftOverDays,
  draftRecipe,
  draftTitle,
  estimateDraft,
  extrasFor,
  hasReading,
  planTitle,
  shortestPossibleDays,
  type CustomPlanDraft,
} from './customPlanDraft'
import { newCustomPlanId } from './customPlanId'
import { Rise, StepAction, StepArrow, StepHeading, StepProgress } from './CreatePlanControls'
import {
  BooksStep,
  DurationStep,
  draftAnswers,
  ExtrasStep,
  NameStep,
  OrderStep,
  SpeedStep,
  SplitStep,
  VersionStep,
  versionName,
  WeekdaysStep,
  type StepProps,
} from './CreatePlanSteps'
import { CreatePlanSummary } from './CreatePlanSummary'
import { PassagesStep } from './PassagesStep'
import { SpreadStep } from './SpreadStep'

type StepId =
  | 'version'
  | 'books'
  | 'passages'
  | 'order'
  | 'duration'
  | 'spread'
  | 'weekdays'
  | 'split'
  | 'extras'
  | 'speed'
  | 'name'

/** « Que lirez-vous ? » has its own page, with its own scroll: it is not among the contents. */
const ALL_STEPS: { id: StepId; Content?: (props: StepProps) => React.ReactNode }[] = [
  { id: 'version', Content: VersionStep },
  { id: 'books', Content: BooksStep },
  { id: 'passages' },
  { id: 'order', Content: OrderStep },
  { id: 'duration', Content: DurationStep },
  { id: 'spread', Content: SpreadStep },
  { id: 'weekdays', Content: WeekdaysStep },
  { id: 'split', Content: SplitStep },
  { id: 'extras', Content: ExtrasStep },
  { id: 'speed', Content: SpeedStep },
  { id: 'name', Content: NameStep },
]
/** The steps of a composed plan only, and those it does without: its list is its order. */
const COMPOSED_STEPS: StepId[] = ['passages', 'spread']
const WHOLE_BOOKS_STEPS: StepId[] = ['order', 'duration', 'split']

/** The moment « Nous préparons votre plan » stays on screen. */
const PREPARING_MS = 1300
/** From this width, on the Web, the steps stay listed beside the question. */
const RAIL_MIN_WIDTH = 860
const MAX_CONTENT_WIDTH = 640

/**
 * « Créer mon plan »: one question a page, then a short preparation and the summary of the plan,
 * with its first day, its pace and its minutes, before the reader creates it.
 */
/** The books of a Bible, in its order: the deuterocanon only where it has them. */
// The books the plan's Bible holds: its canon, within one Testament for Parole vivante and the like.
const canonOf = (version: string) => getBibleVersionBookIds(version)

const CreatePlanScreen = () => {
  const { t, i18n } = useTranslation()
  const router = useRouter()
  const dispatch = useDispatch()
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en'
  const defaultVersion = useDefaultBibleVersion()
  const today = useLocalReadingDate()
  const [draft, setDraft] = useState<CustomPlanDraft>(() =>
    defaultDraft(defaultVersion, canonOf(defaultVersion), today)
  )
  const canon = canonOf(draft.version)
  const skipped = draft.composing ? WHOLE_BOOKS_STEPS : COMPOSED_STEPS
  const STEPS = ALL_STEPS.filter(
    ({ id }) =>
      !skipped.includes(id) &&
      // A Bible with nothing to add to each day (Parole vivante) has no Extras step.
      (id !== 'extras' || extrasFor(canon).length > 0)
  )
  const SUMMARY = STEPS.length
  const TOTAL = STEPS.length + 1
  const [step, setStep] = useState(0)
  const [visited, setVisited] = useState(0)
  const [preparing, setPreparing] = useState(false)
  const [width, setWidth] = useState(0)
  const stepsSheet = useRef<SheetRef>(null)
  // The catalog is a virtualized list: it stays out of the page's ScrollView.
  const versionsSheet = useRef<SheetRef>(null)
  const scroll = useRef<ScrollView>(null)
  const rail = Platform.OS === 'web' && width >= RAIL_MIN_WIDTH
  // The plan is made again only when a choice changes it: not on each letter of its name.
  const shape = JSON.stringify({ ...draft, name: '' })
  const estimate = useMemo(
    () => estimateDraft(JSON.parse(shape) as CustomPlanDraft, lang),
    [shape, lang]
  )
  const onSummary = step === SUMMARY
  const shortest =
    onSummary && estimate?.verdict === 'impossible' ? shortestPossibleDays(draft, lang) : undefined
  const generatedTitle = draftTitle(draft, canon, estimate?.plan.days.length ?? draft.days, t)
  const title = planTitle(draft.name, generatedTitle)

  useEffect(() => {
    if (!preparing) return
    const timer = setTimeout(() => setPreparing(false), PREPARING_MS)
    return () => clearTimeout(timer)
  }, [preparing])

  const update = (change: Partial<CustomPlanDraft>) =>
    setDraft(current => {
      const { version } = change
      return version && version !== current.version
        ? draftInVersion(
            { ...current, ...change },
            version,
            canonOf(current.version),
            canonOf(version)
          )
        : { ...current, ...change }
    })

  const goTo = (next: number) => {
    stepsSheet.current?.dismiss()
    setStep(next)
    setVisited(current => Math.max(current, next))
    if (next === SUMMARY && step !== SUMMARY) setPreparing(true)
    scroll.current?.scrollTo({ y: 0, animated: false })
  }

  // The first step still without an answer: nothing past it opens, by the arrow or the list.
  const unanswered = STEPS.findIndex(
    ({ id }) =>
      (id === (draft.composing ? 'passages' : 'books') && !hasReading(draft)) ||
      (id === 'weekdays' && !draft.weekdays.length)
  )
  const canContinue = step !== unanswered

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

  const answers = draftAnswers(draft, canon, lang, t)
  const stepName = (index: number) =>
    index === SUMMARY ? t('customPlan.summary') : t(`customPlan.steps.${STEPS[index].id}`)

  const stepList = (
    <Box className="gap-[2px]">
      {[...STEPS.map((_, index) => index), SUMMARY].map(index => {
        const current = index === step
        const reachable = index <= visited && (unanswered < 0 || index <= unanswered)
        const done = reachable && !current && index < SUMMARY && index !== unanswered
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

  // Wide Web keeps the steps listed beside the question; elsewhere the step number opens them.
  const eyebrow = rail ? (
    <Text className="text-grey text-[12px] font-bold uppercase tracking-[1px] text-center">
      {t('customPlan.stepShort', { step: step + 1, total: TOTAL })}
    </Text>
  ) : (
    <Link
      onPress={() => stepsSheet.current?.present()}
      accessibilityRole="button"
      accessibilityHint={t('customPlan.allSteps')}
      className="self-center flex-row items-center gap-[4px] rounded-full bg-surface pl-[12px] pr-[8px] py-[5px]"
    >
      <Text className="text-default font-bold text-[13px]">
        {t('customPlan.stepShort', { step: step + 1, total: TOTAL })}
      </Text>
      <FeatherIcon name="chevron-down" size={14} color="grey" />
    </Link>
  )

  const current = STEPS[step]
  const Step = current?.Content
  const stage =
    current?.id === 'passages' ? (
      <PassagesStep
        draft={draft}
        update={update}
        canon={canon}
        eyebrow={eyebrow}
        maxWidth={MAX_CONTENT_WIDTH}
      />
    ) : (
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
          // A step stands a third of the way down the page; a longer one scrolls from the top.
          flexGrow: 1,
        }}
      >
        {Step ? (
          <>
            <Box className="flex-1 max-h-[120px]" />
            <Rise key={step} step>
              <StepHeading eyebrow={eyebrow} title={t(`customPlan.questions.${STEPS[step].id}`)} />
              <Step
                draft={draft}
                update={update}
                canon={canon}
                today={today}
                openVersions={() => versionsSheet.current?.present()}
                generatedTitle={generatedTitle}
                estimate={estimate}
                next={() => goTo(step + 1)}
              />
            </Rise>
            <Box className="flex-[2]" />
          </>
        ) : preparing || !estimate ? (
          <Rise key="preparing" step className="items-center gap-[16px] pt-[80px]">
            <ActivityIndicator size="large" />
            <Text className="text-default font-bold text-[22px] text-center">
              {t('customPlan.preparing')}
            </Text>
            <Text className="text-grey text-[15px] text-center">
              {estimate
                ? t('customPlan.preparingDetail', { count: estimate.plan.days.length })
                : t(draft.composing ? 'customPlan.compose.none' : 'customPlan.noBooks')}
            </Text>
          </Rise>
        ) : (
          <CreatePlanSummary
            draft={draft}
            estimate={estimate}
            lang={lang}
            title={title}
            shortest={shortest}
            onUseDays={days => update(draftOverDays(draft, days))}
            onEditStep={id => {
              // A composed plan sets its days with « Comment répartir ? ».
              const wanted = id === 'duration' && draft.composing ? 'spread' : id
              goTo(STEPS.findIndex(item => item.id === wanted))
            }}
            eyebrow={eyebrow}
            versionLabel={versionName(draft.version, lang)}
          />
        )}
      </ScrollView>
    )

  return (
    <Container className="bg-canvas" reserveBottom>
      <Header hasBackButton title={t('customPlan.screenTitle')} />
      <Box className="flex-1" onLayout={event => setWidth(event.nativeEvent.layout.width)}>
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
          {/* The whole width: back on the left edge, next on the right. */}
          <Box className="flex-row items-center justify-between gap-[12px] px-[20px] py-[12px]">
            {step > 0 ? (
              <StepArrow
                direction="back"
                label={t('customPlan.back')}
                onPress={() => goTo(step - 1)}
              />
            ) : (
              <Box className="w-[44px] h-[44px]" />
            )}
            {/* The summary needs no progress: back, and the button that creates the plan. */}
            {!onSummary && <StepProgress step={step + 1} total={TOTAL} />}
            {onSummary ? (
              <StepAction
                label={t('customPlan.create')}
                onPress={create}
                disabled={preparing || !estimate || estimate.verdict === 'impossible'}
              />
            ) : (
              <StepArrow
                direction="next"
                label={t('customPlan.continue')}
                onPress={() => goTo(step + 1)}
                disabled={!canContinue}
              />
            )}
          </Box>
        </Box>
      </Box>
      <BibleDefaultSelectorSheet
        kind="reading"
        readerRows
        selectedVersionId={draft.version}
        sheetRef={versionsSheet}
        title={t('customPlan.version.choose')}
        onSelect={version => update({ version })}
      />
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
