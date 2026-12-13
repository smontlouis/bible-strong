import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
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

import BibleMapTab from './BibleMapTab'
import { JOURNEY_SCENARIOS } from './fakeJourney'
import { StepFamilyDetail, StepsList } from './StepsTab'
import type { StepFamilyId, StepTarget } from './steps'
import StreakTab from './StreakTab'
import { useJourney } from './useJourney'

export type JourneyTab = 'bible' | 'steps' | 'streak' | 'cards'

const TABS: JourneyTab[] = ['bible', 'steps', 'streak', 'cards']

/**
 * « Mon parcours » (ADR-0128): the way the reader has walked in Scripture, in four tabs, Ma Bible,
 * Étapes, Série and the album of the cards, read from their own journal. In development builds a
 * menu switches to the prototype's fake journals (`fakeJourney.ts`).
 */
const JourneyScreen = () => {
  const { t } = useTranslation()
  const params = useLocalSearchParams<{ tab?: string }>()
  const pushRouteOnce = usePushRouteOnce()
  const version = useDefaultBibleVersion()
  const { journey, setScenario } = useJourney()
  const [tab, setTab] = useState<JourneyTab>(
    TABS.includes(params.tab as JourneyTab) ? (params.tab as JourneyTab) : 'bible'
  )
  const [family, setFamily] = useState<StepFamilyId>()
  const selectedFamily =
    tab === 'steps' ? journey.families.find(item => item.id === family) : undefined

  // Opens the Bible on that chapter, or on that verse, as the lists of highlights do: on this
  // screen, Back returns to the journey. Not in a new tab.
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

  const open = (target: StepTarget) => {
    if (target.kind === 'journey') {
      setFamily(undefined)
      setTab(target.tab)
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

  // The reader's say over the journal (ADR-0128): stop it, resume it, or empty it everywhere.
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

  const menu = (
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
      ]}
      onPressAction={({ nativeEvent }) => {
        if (nativeEvent.event === 'pause') dispatch(setJournalPaused(true))
        else if (nativeEvent.event === 'resume') dispatch(setJournalPaused(false))
        else if (nativeEvent.event === 'clear') void clear()
        const scenario = scenarios.find(item => item === nativeEvent.event)
        if (scenario) setScenario(scenario)
      }}
    >
      <Box className="h-[54px] w-[44px] items-center justify-center">
        <FeatherIcon name="more-vertical" size={18} />
      </Box>
    </MenuView>
  )

  return (
    <Container className="bg-canvas">
      <Header
        hasBackButton
        title={
          selectedFamily
            ? t(`journey.steps.families.${selectedFamily.id}.name`)
            : t('journey.title')
        }
        onCustomBackPress={selectedFamily ? () => setFamily(undefined) : undefined}
        rightComponent={menu}
      />
      {!selectedFamily && paused && (
        <Box className="w-full max-w-[600px] self-center px-[20px] pt-[12px]">
          <Text className="text-[13px] leading-[18px] text-grey">
            {t('journey.settings.paused')}
          </Text>
        </Box>
      )}
      {!selectedFamily && (
        <Box className="w-full max-w-[600px] self-center px-[20px] pt-[12px] pb-[8px]">
          <SegmentedControl<JourneyTab>
            options={TABS.map(value => ({ value, label: t(`journey.tabs.${value}`) }))}
            value={tab}
            onChange={setTab}
          />
        </Box>
      )}
      {tab === 'cards' ? (
        <Box className="flex-1 w-full max-w-[860px] self-center">
          <CardCollectionScreen embedded />
        </Box>
      ) : (
        <ScrollView
          backgroundColor="canvas"
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 40 }}
        >
          <Box className="w-full max-w-[600px] self-center px-[20px]">
            {tab === 'bible' && <BibleMapTab journey={journey} onOpenChapter={openChapter} />}
            {tab === 'steps' &&
              (selectedFamily ? (
                <StepFamilyDetail family={selectedFamily} onOpen={open} />
              ) : (
                <StepsList families={journey.families} onSelect={setFamily} />
              ))}
            {tab === 'streak' && <StreakTab journey={journey} />}
          </Box>
        </ScrollView>
      )}
    </Container>
  )
}

export default JourneyScreen
