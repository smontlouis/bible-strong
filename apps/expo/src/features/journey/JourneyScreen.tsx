import { Redirect, Slot, Stack, useLocalSearchParams, usePathname, useRouter } from 'expo-router'
import { useAtom } from 'jotai'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useDispatch } from 'react-redux'

import { useConfirmDialog } from '~common/ConfirmDialog/useConfirmDialog'
import FiltersHeader from '~common/FiltersHeader'
import Header from '~common/Header'
import Loading from '~common/Loading'
import Box, { HStack } from '~common/ui/Box'
import Container from '~common/ui/Container'
import { FeatherIcon } from '~common/ui/Icon'
import { type MenuAction, MenuView } from '~common/ui/MenuView'
import ScrollView from '~common/ui/ScrollView'
import SegmentedControl from '~common/ui/SegmentedControl'
import CardCollectionScreen from '~features/entity-cards/CardCollectionScreen'
import { cardAlbumFilters, journeyCardAlbumViewAtom } from '~features/entity-cards/cardAlbumView'
import { useCardAlbumActions } from '~features/entity-cards/useCardAlbumActions'
import { useCardCollectionEnabled } from '~features/entity-cards/useCardCollectionEnabled'
import { getBook } from '~helpers/bibleBookCatalog'
import { useDevToolsEnabled } from '~helpers/devToolsAccess'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { clearActivityJournal } from '~redux/modules/activity'
import { useDefaultBibleVersion } from '~state/useDefaultBibleVersion'
import { useTheme } from '~themes/ThemeProvider'

import BibleMapTab from './BibleMapTab'
import { JOURNEY_SCENARIOS } from './fakeJourney'
import {
  isJourneyTab,
  isStepFamilyId,
  JOURNEY_ELSEWHERE_PATH,
  JOURNEY_TABS,
  journeyStepPath,
  journeyTabPath,
  type JourneyTab,
} from './journeyRoutes'
import {
  BADGE_CASES,
  CARD_CASES,
  CHAPTER_CASES,
  type JourneyCasePart,
  type JourneyCases,
  RESERVE_CASES,
  STREAK_CASES,
} from './prototypeCases'
import { announceSteps, type ReachedStep } from './stepAnnouncements'
import { StepFamilyDetail, StepsList } from './StepsTab'
import type { StepTarget } from './steps'
import StreakTab from './StreakTab'
import { useJourney, useJourneyCollectedCards, useJourneyRouteAccess } from './useJourney'
import { useLampAlerts } from './useLampAlerts'

/**
 * « Mon parcours » (ADR-0128): the way the reader has walked in Scripture, in four tabs, Ma Bible,
 * Étapes, Série and the album of the cards, read from their own journal, and a page per badge.
 * Each has its address (`journeyRoutes.ts`). With the dev tools a menu switches to the
 * prototype's fake journals (`fakeJourney.ts`).
 */

/** The pages of « Mon parcours », once Remote Config lets this reader in: blank while it answers. */
export const JourneyLayout = () => {
  const theme = useTheme()
  const { t } = useTranslation()
  const access = useJourneyRouteAccess()
  // A link opened at a cold start waits for Remote Config: the page says so, and Back leaves it.
  if (access === 'pending')
    return (
      <Container className="bg-canvas">
        <Header hasBackButton title={t('journey.title')} />
        <Loading />
      </Container>
    )
  if (access === 'closed') return <Redirect href="/" />
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.canvas } }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="steps/[family]" />
      <Stack.Screen name="elsewhere" />
    </Stack>
  )
}

/** `/journey`, from older links: the journey's summary is on the app's home, so Série opens. */
export const JourneyIndex = () => <Redirect href={journeyTabPath('streak')} />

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

/**
 * With the tools of development, under the title, what the page shows in place of the reader's journal: the
 * prototype's scenario and how many parts follow a chosen case. Nothing on the reader's own data.
 */
const useTestMarker = () => {
  const { t } = useTranslation()
  const { source, cases } = useJourney()
  const devTools = useDevToolsEnabled()
  if (!devTools) return undefined
  const count = Object.values(cases).filter(value => value !== undefined).length
  if (source === 'real' && count === 0) return undefined
  const scenario = t(`journey.prototype.scenarios.${source}`)
  return count
    ? t('journey.prototype.markerCases', { scenario, count })
    : t('journey.prototype.marker', { scenario })
}

/** On Cartes, beside the menu: the album's filter button, as on the album's own page. */
const JourneyCardsFilter = () => {
  const { t } = useTranslation()
  const [view, setView] = useAtom(journeyCardAlbumViewAtom)
  return (
    <FiltersHeader
      buttonOnly
      title={t('collection.title')}
      filters={cardAlbumFilters(view, setView, t)}
      onReset={() => setView({ filter: 'all', order: 'bible' })}
    />
  )
}

/**
 * The reader's say over the journal (ADR-0128): empty it everywhere; and over the lamp's
 * notifications on this device.
 */
const JourneyMenu = () => {
  const { t } = useTranslation()
  const { journey, setScenario, cases, setCase, resetCases } = useJourney()
  const devTools = useDevToolsEnabled()
  const router = useRouter()
  // On Cartes, the album's own actions join this menu: one menu per page.
  const onCards = usePathname().split('/').pop() === 'cards'
  const album = useCardAlbumActions()
  const dispatch = useDispatch()
  const confirm = useConfirmDialog()
  const lampAlerts = useLampAlerts()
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
  const scenarios = devTools ? (['real', ...JOURNEY_SCENARIOS] as const) : []

  // With the tools of development, a submenu per part sets its test case; « Selon le scénario » gives it
  // back to the journal shown.
  const casePart = <Part extends JourneyCasePart>(
    part: Part,
    values: readonly NonNullable<JourneyCases[Part]>[]
  ): MenuAction => ({
    id: `case:${part}`,
    // The menu has no subtitles: the case chosen follows the part's name.
    title:
      cases[part] === undefined
        ? t(`journey.prototype.cases.${part}`)
        : `${t(`journey.prototype.cases.${part}`)} · ${t(
            `journey.prototype.cases.${part}Values.${String(cases[part])}`
          )}`,
    subactions: [
      {
        id: `case:${part}:`,
        title: t('journey.prototype.cases.fromScenario'),
        state: cases[part] === undefined ? 'on' : undefined,
      },
      ...values.map(value => ({
        id: `case:${part}:${String(value)}`,
        title: t(`journey.prototype.cases.${part}Values.${String(value)}`),
        state: cases[part] === value ? ('on' as const) : undefined,
      })),
    ],
  })
  const devActions: MenuAction[] = devTools
    ? [
        {
          id: 'scenario',
          title: `${t('journey.prototype.scenario')} · ${t(
            `journey.prototype.scenarios.${journey.scenario}`
          )}`,
          subactions: scenarios.map(scenario => ({
            id: `scenario:${scenario}`,
            title: t(`journey.prototype.scenarios.${scenario}`),
            state: scenario === journey.scenario ? ('on' as const) : undefined,
          })),
        },
        casePart('streak', STREAK_CASES),
        casePart('reserves', RESERVE_CASES),
        casePart('chapters', CHAPTER_CASES),
        casePart('badges', BADGE_CASES),
        casePart('cards', CARD_CASES),
        { id: 'cases-reset', title: t('journey.prototype.cases.reset') },
        {
          id: 'announce',
          title: t('journey.prototype.announce'),
          subactions: [
            { id: 'announce-one', title: t('journey.prototype.announceOne') },
            { id: 'announce-many', title: t('journey.prototype.announceMany') },
          ],
        },
      ]
    : []

  return (
    <MenuView
      accessibilityLabel={t('journey.settings.menu')}
      actions={[
        ...devActions,
        ...(onCards
          ? ([
              { id: 'cards-disable', title: t('collection.disable'), image: 'xmark.circle' },
              {
                id: 'cards-reset',
                title: t('collection.reset'),
                image: 'trash',
                attributes: { destructive: true, disabled: album.collectedCount === 0 },
              },
            ] satisfies MenuAction[])
          : []),
        ...(lampAlerts.available
          ? ([
              {
                id: 'lamp-alerts',
                title: t('journey.lamp.setting.title'),
                image: 'bell',
                state: lampAlerts.on ? 'on' : 'off',
              },
            ] satisfies MenuAction[])
          : []),
        {
          id: 'clear',
          title: t('journey.settings.clear'),
          image: 'trash',
          attributes: { destructive: true },
        },
      ]}
      onPressAction={({ nativeEvent }) => {
        const event = nativeEvent.event
        if (event === 'clear') void clear()
        else if (event === 'lamp-alerts') void lampAlerts.toggle()
        else if (event === 'cards-disable')
          void album.turnOff(() => router.replace(journeyTabPath('streak') as never))
        else if (event === 'cards-reset') void album.reset()
        else if (event === 'announce-one') announceSteps(TRIAL_ONE)
        else if (event === 'announce-many') announceSteps(TRIAL_MANY)
        else if (event === 'cases-reset') resetCases()
        else if (event.startsWith('scenario:')) {
          const scenario = scenarios.find(item => `scenario:${item}` === event)
          if (scenario) setScenario(scenario)
        } else if (event.startsWith('case:')) {
          const [, part, value] = event.split(':') as [string, JourneyCasePart, string]
          if (!value) setCase(part, undefined)
          else if (part === 'reserves') setCase(part, Number(value) as JourneyCases['reserves'])
          else setCase(part, value as never)
        }
      }}
    >
      <Box className="h-[54px] w-[44px] items-center justify-center">
        <FeatherIcon name="more-vertical" size={18} />
      </Box>
    </MenuView>
  )
}

/**
 * The frame of the four pages, pushed over the home: the title, the menu and the tabs over the
 * page. A tab replaces the other, so Back returns to the home rather than walking through the tabs.
 */
export const JourneyTabsLayout = () => {
  const { t } = useTranslation()
  const router = useRouter()
  // Cards turned off in the settings: the journey has no Cartes tab.
  const cardsEnabled = useCardCollectionEnabled()
  // The address names the tab, except under a badge's page, pushed over the tabs: they keep the
  // one they showed (Étapes, the only way to a badge).
  const last = usePathname().split('/').pop()
  const [tab, setTab] = useState<JourneyTab>(isJourneyTab(last) ? last : 'steps')
  if (isJourneyTab(last) && last !== tab) setTab(last)

  return (
    <Container className="bg-canvas">
      <Header
        hasBackButton
        title={t('journey.title')}
        subTitle={useTestMarker()}
        rightComponent={
          tab === 'cards' ? (
            <HStack className="items-center">
              <JourneyCardsFilter />
              <JourneyMenu />
            </HStack>
          ) : (
            <JourneyMenu />
          )
        }
      />
      <Box className="w-full max-w-[600px] self-center px-[20px] pt-[12px] pb-[8px]">
        <SegmentedControl<JourneyTab>
          options={JOURNEY_TABS.filter(value => value !== 'cards' || cardsEnabled).map(value => ({
            value,
            label: t(`journey.tabs.${value}`),
          }))}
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
  const { journey, source } = useJourney()
  const { openChapter } = useJourneyNavigation()
  const pushRouteOnce = usePushRouteOnce()
  return (
    <TabPage>
      <BibleMapTab
        journey={journey}
        onOpenChapter={openChapter}
        // A scenario of the prototype is not the reader's journal: nothing to mark in it.
        onMark={
          source === 'real'
            ? () => pushRouteOnce({ pathname: JOURNEY_ELSEWHERE_PATH as never })
            : undefined
        }
      />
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

export const JourneyCardsTab = () => {
  const collected = useJourneyCollectedCards()
  // Cards turned off in the settings: an old link to the tab opens Série.
  if (!useCardCollectionEnabled()) return <Redirect href={journeyTabPath('streak')} />
  return (
    <Box className="flex-1 w-full max-w-[860px] self-center">
      <CardCollectionScreen embedded collected={collected} />
    </Box>
  )
}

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
