import { Redirect, Slot, Stack, useLocalSearchParams, usePathname, useRouter } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux'

import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import Header from '~common/Header'
import Box from '~common/ui/Box'
import Container from '~common/ui/Container'
import { FeatherIcon } from '~common/ui/Icon'
import { MenuView } from '~common/ui/MenuView'
import ScrollView from '~common/ui/ScrollView'
import SegmentedControl from '~common/ui/SegmentedControl'
import Text from '~common/ui/Text'
import CardCollectionScreen from '~features/entity-cards/CardCollectionScreen'
import { getBook } from '~helpers/bibleBookCatalog'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { clearActivityJournal, setJournalPaused } from '~redux/modules/activity'
import type { RootState } from '~redux/modules/reducer'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import { useTheme } from '~themes/ThemeProvider'

import BibleMapTab from './BibleMapTab'
import { JOURNEY_SCENARIOS } from './fakeJourney'
import {
  isJourneyTab,
  isStepFamilyId,
  JOURNEY_TABS,
  journeyStepPath,
  journeyTabPath,
  type JourneyTab,
} from './journeyRoutes'
import { announceSteps, type ReachedStep } from './stepAnnouncements'
import { StepFamilyDetail, StepsList } from './StepsTab'
import type { StepTarget } from './steps'
import StreakTab from './StreakTab'
import { useJourney, useJourneyRouteAccess } from './useJourney'

/**
 * « Mon parcours » (ADR-0128): the way the reader has walked in Scripture, in four tabs, Ma Bible,
 * Étapes, Série and the album of the cards, read from their own journal, and a page per badge.
 * Each has its address (`journeyRoutes.ts`). In development builds a menu switches to the
 * prototype's fake journals (`fakeJourney.ts`).
 */

/** The pages of « Mon parcours », once Remote Config lets this reader in: blank while it answers. */
export const JourneyLayout = () => {
  const theme = useTheme()
  const access = useJourneyRouteAccess()
  if (access === 'pending') return <Box className="flex-1 bg-canvas" />
  if (access === 'closed') return <Redirect href="/" />
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.canvas } }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="steps/[family]" />
    </Stack>
  )
}

/** `/journey` alone opens the first tab. */
export const JourneyIndex = () => <Redirect href={journeyTabPath()} />

/** Where a page of the journey leads: the Bible, a study, a Strong word, a tab or a badge. */
const useJourneyNavigation = () => {
  const router = useRouter()
  const pushRouteOnce = usePushRouteOnce()
  const version = useDefaultBibleVersion()

  // Opens the Bible on that chapter, or on that verse, as the lists of highlights do: Back
  // returns to the journey. Not in a new tab.
  const openChapter = (book: number, chapter: number, verse?: number) => {
    pushRouteOnce({
      pathname: '/bible-view',
      params: {
        // A verse opens focused on it, as a highlight does; a chapter opens whole.
        contextDisplayMode: verse === undefined ? 'fullChapter' : 'focused',
        book: JSON.stringify(getBook(book)),
        chapter: String(chapter),
        verse: String(verse ?? 1),
        version,
        ...(verse !== undefined && { focusVerses: JSON.stringify([verse]) }),
      },
    })
  }

  const openTarget = (target: StepTarget) => {
    if (target.kind === 'journey') {
      // Back down to the tabs, then on the one the tier names: the badge's page leaves the stack,
      // so Back from there leaves the journey.
      router.dismiss()
      router.replace(journeyTabPath(target.tab) as never)
      return
    }
    if (target.kind === 'study') {
      pushRouteOnce({ pathname: '/edit-study', params: { studyId: target.id } })
      return
    }
    if (target.kind === 'strong') {
      pushRouteOnce({
        pathname: '/strong',
        params: { book: String(target.book), reference: target.reference },
      })
      return
    }
    openChapter(target.book, target.chapter, target.verse)
  }

  return { openChapter, openTarget }
}

/** In development, the menu tries the announcement of one step reached, and of five at once. */
const TRIAL_ONE: ReachedStep[] = [{ family: 'annotate', level: 7 }]
const TRIAL_MANY: ReachedStep[] = [
  { family: 'keep', level: 8 },
  { family: 'annotate', level: 4 },
  { family: 'build', level: 3 },
  { family: 'meet', level: 1 },
  { family: 'read', level: 0 },
]

/** The reader's say over the journal (ADR-0128): stop it, resume it, or empty it everywhere. */
const JourneyMenu = () => {
  const { t } = useTranslation()
  const { journey, setScenario } = useJourney()
  const dispatch = useDispatch()
  const confirm = useConfirmDialog()
  const paused = useSelector((state: RootState) => !!state.activity.paused)
  const clear = async () => {
    const confirmed = await confirm({
      title: t('journey.settings.clearTitle'),
      message: t('journey.settings.clearMessage'),
      confirmLabel: t('journey.settings.clearConfirm'),
      cancelLabel: t('Annuler'),
      destructive: true,
    })
    if (confirmed) dispatch(clearActivityJournal())
  }
  const scenarios = __DEV__ ? (['real', ...JOURNEY_SCENARIOS] as const) : []

  return (
    <MenuView
      accessibilityLabel={t('journey.settings.menu')}
      actions={[
        paused
          ? { id: 'resume', title: t('journey.settings.resume'), image: 'play' }
          : { id: 'pause', title: t('journey.settings.pause'), image: 'pause' },
        {
          id: 'clear',
          title: t('journey.settings.clear'),
          image: 'trash',
          attributes: { destructive: true },
        },
        ...scenarios.map(scenario => ({
          id: scenario,
          title: t(`journey.prototype.scenarios.${scenario}`),
          state: scenario === journey.scenario ? ('on' as const) : undefined,
        })),
        ...(__DEV__
          ? [
              { id: 'announce-one', title: t('journey.prototype.announceOne') },
              { id: 'announce-many', title: t('journey.prototype.announceMany') },
            ]
          : []),
      ]}
      onPressAction={({ nativeEvent }) => {
        if (nativeEvent.event === 'pause') dispatch(setJournalPaused(true))
        else if (nativeEvent.event === 'resume') dispatch(setJournalPaused(false))
        else if (nativeEvent.event === 'clear') void clear()
        else if (nativeEvent.event === 'announce-one') announceSteps(TRIAL_ONE)
        else if (nativeEvent.event === 'announce-many') announceSteps(TRIAL_MANY)
        const scenario = scenarios.find(item => item === nativeEvent.event)
        if (scenario) setScenario(scenario)
      }}
    >
      <Box className="h-[54px] w-[44px] items-center justify-center">
        <FeatherIcon name="more-vertical" size={18} />
      </Box>
    </MenuView>
  )
}

/**
 * The frame of the four tabs: the title, the menu and the tabs over the page of the tab. A tab
 * replaces the other, so Back leaves the journey rather than walking through the tabs seen.
 */
export const JourneyTabsLayout = () => {
  const { t } = useTranslation()
  const router = useRouter()
  // The address names the tab, except under a badge's page, pushed over the tabs: they keep the
  // one they showed (Étapes, the only way to a badge).
  const last = usePathname().split('/').pop()
  const [tab, setTab] = useState<JourneyTab>(isJourneyTab(last) ? last : 'steps')
  if (isJourneyTab(last) && last !== tab) setTab(last)
  const paused = useSelector((state: RootState) => !!state.activity.paused)

  return (
    <Container className="bg-canvas">
      <Header hasBackButton title={t('journey.title')} rightComponent={<JourneyMenu />} />
      {paused && (
        <Box className="w-full max-w-[600px] self-center px-[20px] pt-[12px]">
          <Text className="text-[13px] leading-[18px] text-grey">
            {t('journey.settings.paused')}
          </Text>
        </Box>
      )}
      <Box className="w-full max-w-[600px] self-center px-[20px] pt-[12px] pb-[8px]">
        <SegmentedControl<JourneyTab>
          options={JOURNEY_TABS.map(value => ({ value, label: t(`journey.tabs.${value}`) }))}
          value={tab}
          onChange={value => router.replace(journeyTabPath(value) as never)}
        />
      </Box>
      <Slot />
    </Container>
  )
}

/** The scrolling column of a tab, as wide as a phone on a larger screen. */
const TabPage = ({ children }: { children: ReactNode }) => (
  <ScrollView
    backgroundColor="canvas"
    style={{ flex: 1 }}
    contentContainerStyle={{ paddingTop: 12, paddingBottom: 40 }}
  >
    <Box className="w-full max-w-[600px] self-center px-[20px]">{children}</Box>
  </ScrollView>
)

export const JourneyBibleTab = () => {
  const { journey } = useJourney()
  const { openChapter } = useJourneyNavigation()
  return (
    <TabPage>
      <BibleMapTab journey={journey} onOpenChapter={openChapter} />
    </TabPage>
  )
}

export const JourneyStepsTab = () => {
  const router = useRouter()
  const { journey } = useJourney()
  return (
    <TabPage>
      <StepsList
        families={journey.families}
        onSelect={family => router.push(journeyStepPath(family) as never)}
      />
    </TabPage>
  )
}

export const JourneyStreakTab = () => {
  const { journey } = useJourney()
  return (
    <TabPage>
      <StreakTab journey={journey} />
    </TabPage>
  )
}

export const JourneyCardsTab = () => (
  <Box className="flex-1 w-full max-w-[860px] self-center">
    <CardCollectionScreen embedded />
  </Box>
)

/** The page of one badge, `/journey/steps/[family]`: an unknown badge leads to the badges. */
export const JourneyStepScreen = () => {
  const { t } = useTranslation()
  const { family: id } = useLocalSearchParams<{ family: string }>()
  const { journey } = useJourney()
  const { openTarget } = useJourneyNavigation()
  const family = isStepFamilyId(id) ? journey.families.find(item => item.id === id) : undefined
  if (!family) return <Redirect href={journeyTabPath('steps')} />

  return (
    <Container className="bg-canvas">
      <Header
        hasBackButton
        title={t(`journey.steps.families.${family.id}.name`)}
        rightComponent={<JourneyMenu />}
      />
      <TabPage>
        <StepFamilyDetail family={family} onOpen={openTarget} />
      </TabPage>
    </Container>
  )
}
