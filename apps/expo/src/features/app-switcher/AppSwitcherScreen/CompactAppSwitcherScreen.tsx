import { compactWorkspaceDrawerAtom } from '../workspaceViewTracking'
import { useNavigation } from 'expo-router'
import { useAtomValue, useSetAtom } from 'jotai/react'
import React, { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Platform, StyleSheet, useWindowDimensions } from 'react-native'
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import Box, { AnimatedBox } from '~common/ui/Box'
import BottomTabBar from '~features/app-switcher/BottomTabBar/BottomTabBar'
import { Home } from '~features/home/HomeScreen'
import { More } from '~features/settings/MoreScreen'
import { TabBarNewsMessagePeek } from '~features/news/NewsMessagePeek'
import { subscribeToHardwareBackPress } from '~helpers/hardwareBackPress'
import { runAfterInteractions } from '~helpers/runAfterInteractions'
import { tabsCountAtom } from '../../../state/tabs'
import SharedBibleDOM from '~features/bible/SharedBibleDOM'
import CachedTabScreens from '../CachedTabScreens'
import { WorkspaceReaderHost } from '../WorkspaceReader'
import { TabContextProvider } from '../context/TabContext'
import TabPreviewCarousel from '../TabPreviewCarousel/TabPreviewCarousel'
import TabGroupPager from './TabGroupPager'
type AppSwitcherScreenFuncs = {
  openMenu: () => void
  openHome: () => void
}

export const TAB_PREVIEW_SCALE = 0.6

const DRAWER_WIDTH_PERCENT = 0.95
const MAX_DRAWER_WIDTH = 450

/** How long after the start settles the home is built out of sight, clear of the Bible's load. */
const HOME_PREBUILD_DELAY_MS = 1500

const AppSwitcherScreen = ({ openHome, openMenu }: AppSwitcherScreenFuncs) => (
  <TabContextProvider>
    <Box nativeID="compact-workspace" className="flex-1 bg-canvas overflow-hidden">
      <TabGroupPager />
      {/* Native mounts the reader once in WorkspaceLayout and shows it here (WorkspaceReader). */}
      {Platform.OS === 'web' ? (
        <>
          <CachedTabScreens />
          <SharedBibleDOM />
        </>
      ) : (
        <WorkspaceReaderHost layout="compact" />
      )}
      <TabPreviewCarousel />
      <TabBarNewsMessagePeek />
      <BottomTabBar openMenu={openMenu} openHome={openHome} />
    </Box>
  </TabContextProvider>
)

const AppSwitcherScreenWrapper = () => {
  const navigation = useNavigation()
  const setDrawer = useSetAtom(compactWorkspaceDrawerAtom)
  const { width: screenWidth } = useWindowDimensions()
  const drawerWidth = Math.min(screenWidth * DRAWER_WIDTH_PERCENT, MAX_DRAWER_WIDTH)

  const tabsCount = useAtomValue(tabsCountAtom)
  const isMenuOpen = useRef(false)
  const isHomeOpen = useRef(false)
  const [hasOpenedMenu, setHasOpenedMenu] = useState(false)
  const [hasOpenedHome, setHasOpenedHome] = useState(false)

  // SharedValue pour la position: -1 (menu), 0 (centre), 1 (home)
  const position = useSharedValue(0)

  useEffect(() => () => setDrawer(null), [setDrawer])

  // The home is built out of sight once the app has settled after its start, so the first tap on
  // « Accueil » only slides a drawer that is ready, its carousel included (2026-11-29: building it
  // at the tap made the slide stutter, even on a recent iPhone).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const task = runAfterInteractions(() => {
      timer = setTimeout(() => setHasOpenedHome(true), HOME_PREBUILD_DELAY_MS)
    })
    return () => {
      task.cancel()
      if (timer) clearTimeout(timer)
    }
  }, [])

  const openMenu = () => {
    setDrawer('menu')
    setHasOpenedMenu(true)
    position.set(withSpring(-1))
    isMenuOpen.current = true
  }

  const closeMenu = () => {
    setDrawer(current => (current === 'menu' ? null : current))
    position.set(withSpring(0))
    isMenuOpen.current = false
  }

  const openHome = () => {
    setDrawer('home')
    setHasOpenedHome(true)
    position.set(withSpring(1))
    isHomeOpen.current = true
  }

  const closeHome = () => {
    setDrawer(current => (current === 'home' ? null : current))
    position.set(withSpring(0))
    isHomeOpen.current = false
  }

  const closeDrawers = useEffectEvent(() => {
    closeHome()
    closeMenu()
  })

  // Not the best, but when adding a new tab, close home drawer
  useEffect(() => {
    closeDrawers()
  }, [tabsCount])

  const onHardwareBackPress = useEffectEvent(() => {
    // A page opened from the home or the menu goes back first; the drawer waits under it.
    if (!navigation.isFocused()) return false

    if (isMenuOpen.current) {
      closeMenu()
      return true
    }

    if (isHomeOpen.current) {
      closeHome()
      return true
    }

    return false
  })

  useEffect(() => {
    return subscribeToHardwareBackPress(() => onHardwareBackPress())
  }, [])

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * drawerWidth }],
  }))

  return (
    <Box className="border-continuous overflow-visible flex-[1] bg-canvas">
      <AnimatedBox
        className="overflow-hidden border-continuous flex-row flex-[1]"
        style={[{ width: drawerWidth * 2 + screenWidth, marginLeft: -drawerWidth }, containerStyle]}
      >
        <Box className="overflow-hidden border-continuous" style={{ width: drawerWidth }}>
          {hasOpenedHome && <Home closeHome={closeHome} />}
        </Box>

        <Box className="overflow-hidden border-continuous" style={{ width: screenWidth }}>
          <AppSwitcherScreen openHome={openHome} openMenu={openMenu} />
        </Box>

        {/* The menu drawer leaves a strip of the switcher visible; a hairline marks its edge. */}
        <Box
          className="overflow-hidden border-continuous border-separator"
          style={{ width: drawerWidth, borderLeftWidth: StyleSheet.hairlineWidth }}
        >
          {hasOpenedMenu && <More closeMenu={closeMenu} />}
        </Box>
      </AnimatedBox>
    </Box>
  )
}

export default AppSwitcherScreenWrapper
