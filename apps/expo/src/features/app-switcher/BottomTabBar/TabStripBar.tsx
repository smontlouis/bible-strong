import { useEffect, useRef, useState } from 'react'
import { ScrollView } from 'react-native'
import { useAtomValue } from 'jotai/react'
import { FadeIn, FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AnimatedBox, AnimatedTouchableBox } from '~common/ui/Box'
import { AnimatedText } from '~common/ui/Text'
import { getTabChain } from '~state/tabFollowing'
import { activeGroupAtom, activeTabIdAtom, keptTogetherAtom, tabsAtom } from '~state/tabs'
import { getTableTabIds } from '~state/tabTables'
import { useTheme } from '~themes/ThemeProvider'
import { ChainIcon } from '../HeaderTabActions'
import TabIcon from '../utils/getIconByTabType'
import { useTabAnimations } from '../utils/useTabAnimations'
import { TAB_STRIP_BAR_HEIGHT, useTabStripHeight } from './useTabStripHeight'

const EDGE = 12

/** On a phone, the Tabs kept with the active one, by name, to go from one to another. */
export default function TabStripBar() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const isShown = useTabStripHeight() > 0
  const table = useAtomValue(keptTogetherAtom)
  const tabs = useAtomValue(tabsAtom)
  const group = useAtomValue(activeGroupAtom)
  const activeTabId = useAtomValue(activeTabIdAtom)
  const { slideToIndex } = useTabAnimations()
  // The names last shown stay while the bar folds.
  const [lastTable, setLastTable] = useState(table)
  if (table && table !== lastTable) setLastTable(table)

  // The active one is brought on screen when they do not all fit.
  const scrollRef = useRef<ScrollView>(null)
  const leftsRef = useRef(new Map<string, number>())
  const reveal = (tabId: string, animated: boolean) => {
    const left = leftsRef.current.get(tabId)
    if (left !== undefined) scrollRef.current?.scrollTo({ x: Math.max(0, left - 60), animated })
  }
  useEffect(() => {
    if (activeTabId) reveal(activeTabId, true)
  }, [activeTabId])

  if (!lastTable) return null
  return (
    <AnimatedBox
      testID="tab-strip-bar"
      style={{
        height: TAB_STRIP_BAR_HEIGHT,
        opacity: isShown ? 1 : 0,
        pointerEvents: isShown ? 'auto' : 'none',
        transitionProperty: 'opacity',
        transitionDuration: 200,
      }}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? 'auto' : 'no-hide-descendants'}
      accessibilityRole="tablist"
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          alignItems: 'center',
          gap: 6,
          paddingLeft: EDGE + insets.left,
          paddingRight: EDGE + insets.right,
        }}
      >
        {getTableTabIds(lastTable).map(tabId => {
          const index = tabs.findIndex(({ id }) => id === tabId)
          const tab = tabs[index]
          if (!tab) return null
          const isActive = tabId === activeTabId
          return (
            <AnimatedTouchableBox
              key={tabId}
              className="flex-row items-center h-[32px] px-[11px] gap-[6px] rounded-full"
              hitSlop={{ top: 6, bottom: 6 }}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.title}
              onLayout={({ nativeEvent }) => {
                leftsRef.current.set(tabId, nativeEvent.layout.x)
                if (isActive) reveal(tabId, false)
              }}
              onPress={() => {
                if (!isActive) slideToIndex(index)
              }}
              style={{
                maxWidth: 180,
                backgroundColor: isActive ? theme.colors.lightPrimary : theme.colors.lightGrey,
                transitionProperty: 'backgroundColor',
                transitionDuration: 250,
              }}
            >
              <TabIcon type={tab.type} size={14} />
              <AnimatedText
                className="text-[13px] font-bold shrink"
                numberOfLines={1}
                style={{
                  color: isActive ? theme.colors.primary : theme.colors.default,
                  transitionProperty: 'color',
                  transitionDuration: 250,
                }}
              >
                {tab.title}
              </AnimatedText>
              {/* A Tab may lose its chain by itself: a text already open where the other one goes. */}
              {getTabChain(group, tabId) === 'off' && (
                <AnimatedBox entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)}>
                  <ChainIcon chain="off" size={12} />
                </AnimatedBox>
              )}
            </AnimatedTouchableBox>
          )
        })}
      </ScrollView>
    </AnimatedBox>
  )
}
