import { useAtomValue } from 'jotai/react'
import { StyleSheet } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { isFullScreenBibleAtom } from 'src/state/app'
import { useBookPose } from '~helpers/useBookPose'
import { AnimatedBox, TouchableBox } from '~common/ui/Box'
import Text from '~common/ui/Text'
import BibleAudioMiniPlayer from '~features/bible-audio/ui/BibleAudioMiniPlayer'
import { useBibleAudioMiniPlayerHeight } from '~features/bible-audio/ui/useBibleAudioMiniPlayerHeight'
import { TAB_ICON_SIZE } from '../utils/constants'
import AddTabButton from './Buttons/AddTabButton'
import BibleButton from './Buttons/BibleButton'
import HomeButton from './Buttons/HomeButton'
import MenuButton from './Buttons/MenuButton'
import SearchButton from './Buttons/SearchButton'
import TabButton from './Buttons/TabButton'
import GroupTitleButton from './GroupTitleButton'
import TabStripBar from './TabStripBar'
import useBottomTabBar from './useBottomTabBar'
import useTabBarSwipeGesture from './useTabBarSwipeGesture'
import { useTabStripHeight } from './useTabStripHeight'
type BottomTabBarProps = {
  openMenu: () => void
  openHome: () => void
}

const BottomTabBar = ({ openMenu, openHome }: BottomTabBarProps) => {
  const { t } = useTranslation()
  const { onPress, isViewMode, listStyles, viewStyles } = useBottomTabBar()
  const { panGesture } = useTabBarSwipeGesture()
  const insets = useSafeAreaInsets()
  // The small audio player is the bar's top row while a passage is loaded.
  const miniPlayerHeight = useBibleAudioMiniPlayerHeight()
  const tabStripHeight = useTabStripHeight()
  const bottomBarHeight = TAB_ICON_SIZE + tabStripHeight + miniPlayerHeight + insets.bottom
  // Reading mode shows the pages alone: the bar leaves as in full screen.
  const readingMode = useBookPose()
  const isFullScreenBible = useAtomValue(isFullScreenBibleAtom) || readingMode

  return (
    <AnimatedBox
      className="overflow-hidden border-continuous bg-reverse absolute bottom-[0px] left-[0px] right-[0px] border-separator"
      style={[
        {
          paddingBottom: insets.bottom,
          height: bottomBarHeight,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        {
          transform: [{ translateY: isFullScreenBible ? bottomBarHeight : 0 }],
          // The bar unfolds and folds as the small audio player comes and goes.
          transitionProperty: ['transform', 'height'],
          transitionDuration: 300,
          transitionTimingFunction: 'ease-out',
        },
      ]}
    >
      <BibleAudioMiniPlayer variant="bar" />
      <TabStripBar />
      <GestureDetector gesture={panGesture}>
        <AnimatedBox
          className="overflow-hidden border-continuous flex-row items-center justify-around px-[20px] absolute left-[0px] right-[0px] bottom-[0px]"
          // The rows sit on the bar's foot at their own height, so it folds above them.
          style={[
            {
              height: TAB_ICON_SIZE + insets.bottom,
              paddingBottom: insets.bottom,
              // Clear of a side safe area (a folded iPhone Duo's camera column).
              paddingLeft: 20 + insets.left,
              paddingRight: 20 + insets.right,
            },
            viewStyles,
          ]}
          accessibilityElementsHidden={!isViewMode}
          importantForAccessibility={isViewMode ? 'auto' : 'no-hide-descendants'}
          key="view"
        >
          <HomeButton openHome={openHome} />
          <SearchButton />
          <BibleButton />
          <TabButton />
          <MenuButton openMenu={openMenu} />
        </AnimatedBox>
      </GestureDetector>
      <AnimatedBox
        className="overflow-hidden border-continuous flex-row items-center justify-around px-[20px] absolute left-[0px] right-[0px] bottom-[0px]"
        style={[
          {
            height: TAB_ICON_SIZE + insets.bottom,
            paddingBottom: insets.bottom,
            // Clear of a side safe area (a folded iPhone Duo's camera column).
            paddingLeft: 20 + insets.left,
            paddingRight: 20 + insets.right,
          },
          listStyles,
        ]}
        accessibilityElementsHidden={isViewMode}
        importantForAccessibility={isViewMode ? 'no-hide-descendants' : 'auto'}
        key="list"
      >
        <AddTabButton />
        <GroupTitleButton />
        <TouchableBox
          className="overflow-hidden border-continuous items-center justify-center"
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={t('accessibility.openSelectedTab')}
          style={{ ...(TAB_ICON_SIZE ? { width: TAB_ICON_SIZE, height: TAB_ICON_SIZE } : {}) }}
        >
          <Text className="font-bold">OK</Text>
        </TouchableBox>
      </AnimatedBox>
    </AnimatedBox>
  )
}

export default BottomTabBar
