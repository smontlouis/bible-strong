import { goBackOrHome } from '~navigation/goBackOrHome'
import { useResponsiveWorkspace } from '~features/app-switcher/utils/useResponsiveWorkspace'
import { useTheme } from '~themes/ThemeProvider'
import {
  useWorkspaceHeaderInset,
  WORKSPACE_SIDEBAR_BUTTON_HEIGHT,
} from '~features/app-switcher/workspaceHeaderInset'
import Color from 'color'
import React, { useEffect, useState } from 'react'
import { runAfterInteractions } from '~helpers/runAfterInteractions'
import type { ViewStyle } from 'react-native'
import { useWidePage } from '~common/ui/useWidePage'
import Box, { RightInsetCleared, TouchableBox, useRightInsetToClear } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { HomeScrollView } from '~common/ui/ScrollView'
import { floatingShadow } from '~common/ui/surfaces'
import SignInCard from '~features/sign-in/SignInCard'
import { LinearGradient } from 'expo-linear-gradient'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Events } from './Events'
import HomeCardCollection from './HomeCardCollection'
import HomeDiscovery from './HomeDiscovery'
import HomeExploreGrid from './HomeExploreGrid'
import HomeFooter from './HomeFooter'
import HomeGoFurther from './HomeGoFurther'
import HomeHeader from './HomeHeader'
import HomeResumeSection from './HomeResumeSection'
import HomeSectionTitle from './HomeSectionTitle'
import HomeSubsectionTitle from './HomeSubsectionTitle'
import HomeToday from './HomeToday'
import PlanHome from './PlanHome'
import SessionExpiredNotice from './SessionExpiredNotice'
import { HOME_MAX_WIDTH, HomeLayout } from './homeLayout'
import './homeStyles'
import ProfileStats, { HomeSyncingSpinner } from '~features/profile/components/ProfileStats'
import HomeStrobiExperiences from '~features/strobi-experiences/HomeStrobiExperiences'
import { HomeJourneyTile } from '~features/journey/JourneyEntries'
import HomeKidsTile from '~features/kids/HomeKidsTile'
import { useHomeCovered } from '~features/kids/KidsCover'
import { useJourneyPrototypeEnabled } from '~features/journey/useJourney'

/** Width of the column that stays in place beside the scrolling one on a large Web window. */
const HOME_SIDE_WIDTH = 440
/** Room the side column keeps under its last card. */
const HOME_SIDE_BOTTOM = 32
/**
 * What the header's top clearance exceeds the room above the first rows of « Reprendre » by:
 * lowering the scrolling column by the difference sets those rows level with the search.
 */
const HOME_FLOW_LEAD = 22

// local react props
type HomeProps = {
  closeHome: () => void
  inWorkspace?: boolean
}

/**
 * One home for every size: the sections a phone stacks are the ones a wide window shows, each
 * laying out its rows from the measured column width (see homeLayout.tsx).
 * A Web window with room for two columns sets the reader's own part (greeting, the day, the
 * library) on the left, where it stays in place, and scrolls the rest on the right.
 * Under the header and the day, which needs no title, the groups carry large titles: my work in
 * progress, the reading plans, my library, what the app offers, Strobi's experiences, and partners.
 * Parts inside a group get small titles so they read as belonging to it.
 */
export const Home = ({ closeHome, inWorkspace = false }: HomeProps) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const covered = useHomeCovered()
  const insets = useSafeAreaInsets()
  // The camera of a landscape iPhone, the clock of a folded Duo: the column stays clear of them, while
  // the page itself, and its rows that scroll sideways, run to the edge of the screen.
  const rightInset = useRightInsetToClear()
  // The home's own measure, which follows the window, the sidebar and any panel beside it.
  const page = useWidePage(HOME_SIDE_WIDTH + HOME_MAX_WIDTH)
  const [sideHeight, setSideHeight] = useState(0)
  const split = inWorkspace && page.wide
  // « Mon parcours » (prototype, development builds only) takes the album's tile: the album is
  // one of its tabs.
  const journeyEnabled = useJourneyPrototypeEnabled()
  // Same clearance as HomeHeader: its greeting starts below the sidebar button.
  const headerClearance = useWorkspaceHeaderInset() ? WORKSPACE_SIDEBAR_BUTTON_HEIGHT : 20
  const sideStays = sideHeight > 0 && sideHeight <= page.height
  // The first opening builds what the screen shows; the sections below it (Explorer, the word of
  // the day, Aller plus loin) come once the home is on screen, so the tap does not wait for them.
  const [showBelow, setShowBelow] = useState(false)
  useEffect(() => {
    const task = runAfterInteractions(() => setShowBelow(true))
    return () => task.cancel()
  }, [])

  const resume = (
    <>
      <HomeResumeSection />
      <PlanHome />
    </>
  )
  const side = (
    <>
      <HomeHeader />
      <SessionExpiredNotice className="mt-[16px]" />
      <Box className="pt-[16px]">
        <Events />
      </Box>
      {/* The day needs no title: the date of the header already says it. */}
      <Box className="h-[12px]" />
      <HomeToday />
      {/* On a phone what the reader has under way comes first, before their library. */}
      {!split && resume}
      <HomeSectionTitle title={t('home.myLibrary')} action={<HomeSyncingSpinner />} />
      <ProfileStats home />
      {journeyEnabled ? (
        <>
          <HomeSectionTitle title={t('journey.title')} />
          <HomeJourneyTile />
        </>
      ) : (
        <HomeCardCollection />
      )}
      <SignInCard className="mt-[12px]" />
    </>
  )
  const flow = (
    <>
      {split && resume}
      {showBelow && (
        <>
          <HomeExploreGrid />
          <HomeKidsTile />
          <HomeSubsectionTitle title={t('home.discovery.random')} className="pt-[16px] pb-[4px]" />
          <HomeDiscovery />
          {/* For the readers who see Strobi, whose bubble stays on screen all the way down. */}
          <HomeStrobiExperiences />
          <HomeSectionTitle title={t('Aller plus loin')} />
          <HomeGoFurther />
          <HomeFooter />
        </>
      )}
    </>
  )

  return (
    <Box ref={page.ref} className="overflow-hidden border-continuous bg-canvas flex-[1]">
      <RightInsetCleared>
        {/* Out of the drawing, not unmounted: it keeps its place and its scroll. */}
        <Box className="flex-1" style={{ display: covered ? 'none' : 'flex' }}>
          {split ? (
            <HomeScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                maxWidth: HOME_SIDE_WIDTH + HOME_MAX_WIDTH + rightInset,
                paddingRight: rightInset,
                flexDirection: 'row',
                alignItems: 'flex-start',
              }}
            >
              <Box
                onLayout={({ nativeEvent }) => setSideHeight(Math.round(nativeEvent.layout.height))}
                style={[
                  { width: HOME_SIDE_WIDTH, paddingBottom: HOME_SIDE_BOTTOM },
                  sideStays && ({ position: 'sticky', top: 0 } as unknown as ViewStyle),
                ]}
              >
                <HomeLayout>{side}</HomeLayout>
              </Box>
              <Box
                className="flex-1 min-w-0"
                style={{ marginTop: Math.max(0, headerClearance - HOME_FLOW_LEAD) }}
              >
                <HomeLayout bleed={rightInset}>{flow}</HomeLayout>
              </Box>
            </HomeScrollView>
          ) : (
            <HomeScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                maxWidth: HOME_MAX_WIDTH + rightInset,
                paddingRight: rightInset,
              }}
            >
              <HomeLayout bleed={rightInset}>
                {side}
                {flow}
              </HomeLayout>
            </HomeScrollView>
          )}
        </Box>
        {!inWorkspace && (
          <Box
            className="overflow-hidden border-continuous absolute left-[0px] right-[0px] bottom-[0px] h-[100px] items-center justify-center"
            style={{ paddingBottom: insets.bottom, paddingRight: rightInset }}
          >
            <Box className="overflow-hidden border-continuous absolute top-[0px] bottom-[0px] left-[0px] right-[0px]">
              <LinearGradient
                start={[0.5, 0]}
                end={[0.5, 0.9]}
                style={{ height: 100 }}
                colors={[
                  `${Color(theme.colors.canvas).alpha(0).string()}`,
                  `${theme.colors.canvas}`,
                ]}
              />
            </Box>
            <TouchableBox
              className="overflow-hidden border-continuous items-center justify-center w-[50px] h-[50px] rounded-full bg-surface-raised"
              accessibilityLabel={t('Fermer')}
              accessibilityRole="button"
              activeOpacity={0.8}
              onPress={closeHome}
              // The close button floats above the page, so it is the one home element with a shadow.
              style={{ ...floatingShadow, overflow: 'visible' }}
            >
              <FeatherIcon name="x" size={24} color="grey" />
            </TouchableBox>
          </Box>
        )}
      </RightInsetCleared>
    </Box>
  )
}

const HomeScreen = () => {
  const router = useRouter()
  const closeHome = () => goBackOrHome(router)

  const isWide = useResponsiveWorkspace()
  return <Home closeHome={closeHome} inWorkspace={isWide} />
}
export default HomeScreen
