import { resolveThemeColor } from '~themes/colorValues'
import { useTheme as useStylingTheme, useTheme } from '~themes/ThemeProvider'
import { FlashList, FlashListRef, ListRenderItemInfo, ViewToken } from '@shopify/flash-list'
import { useAtom } from 'jotai/react'
import React, { useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { TouchableOpacity, useWindowDimensions, ViewStyle } from 'react-native'
import { Extrapolation, interpolate, SharedValue, useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
import Box, { AnimatedBox, FadingBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { TAB_ICON_SIZE } from '~features/app-switcher/utils/constants'
import { useBibleAudioMiniPlayerHeight } from '~features/bible-audio/ui/useBibleAudioMiniPlayerHeight'
import { getContrastTextColor } from '~helpers/highlightUtils'
import useCurrentThemeSelector from '~helpers/useCurrentThemeSelector'
import { useAddTabToGroup } from '../../../state/tabGroups'
import { getGroupTabsAtomsAtom, TabGroup } from '../../../state/tabs'
import { useAppSwitcherContext } from '../AppSwitcherContext'
import { useExpandNewTab } from '../utils/useExpandNewTab'
import useTabConstants from '../utils/useTabConstants'
import StaticTabPreview from './StaticTabPreview'
import TabPreview from './TabPreview'
import type { GridCell } from './gridCells'
import { EmptyCell, useGridCells } from './TabSetFrame'
import useAppSwitcher from './useAppSwitcher'
import { useAutoFontSize } from '~helpers/useAutoFontSize'
import { useViewportPercent } from '~helpers/utils'
interface TabGroupPageProps {
  group: TabGroup
  index: number
  isBuffered: boolean
  scrollX: SharedValue<number>
  groupCount: number
}

// Group name header (only for non-default groups)
const GroupHeader = ({
  skipEntering = true,
  skipExiting = false,
  group,
}: {
  group: TabGroup
  skipEntering?: boolean
  skipExiting?: boolean
}) => {
  const stylingTheme = useStylingTheme()

  const { wp } = useViewportPercent()
  const insets = useSafeAreaInsets()
  const { SCREEN_MARGIN } = useTabConstants()
  const { colorScheme } = useCurrentThemeSelector()
  const { fontSize, onTextLayout } = useAutoFontSize(30, wp(70), 20)

  if (group.isDefault) return null

  const textColor = group.color
    ? getContrastTextColor(group.color, colorScheme === 'dark')
    : undefined

  return (
    <FadingBox
      className="overflow-hidden border-continuous pb-[20px] flex-row items-center gap-[12px]"
      keyProp={group.id}
      direction="bottom"
      skipEntering={skipEntering}
      skipExiting={skipExiting}
      style={{ paddingTop: SCREEN_MARGIN + insets.top }}
    >
      <Box
        className="overflow-hidden border-continuous w-[24px] h-[24px] rounded-[8px] items-center justify-center"
        style={{ backgroundColor: resolveThemeColor(stylingTheme, group.color) }}
      >
        <Text className="text-[12px] font-bold" style={{ color: textColor }}>
          {group.tabs?.length ?? 0}
        </Text>
      </Box>
      <Text
        className="text-default flex-[1]"
        numberOfLines={1}
        onTextLayout={onTextLayout}
        // Room for the descenders, which the face's own line height cuts on iOS.
        style={{ fontSize: fontSize || 16, lineHeight: Math.round((fontSize || 16) * 1.4) }}
      >
        {group.name}
      </Text>
    </FadingBox>
  )
}

const TabGroupPage = ({ group, index, isBuffered, scrollX, groupCount }: TabGroupPageProps) => {
  const { t } = useTranslation()
  const { width } = useWindowDimensions()

  // Get split atoms for this specific group (cached)
  const groupTabsAtomsAtom = useMemo(() => getGroupTabsAtomsAtom(group.id), [group.id])
  const [tabsAtoms] = useAtom(groupTabsAtomsAtom)
  const addTabToGroup = useAddTabToGroup()
  const { triggerExpandNewTab } = useExpandNewTab()
  const { TABS_PER_ROW, GAP, SCREEN_MARGIN } = useTabConstants()
  const { PADDING_HORIZONTAL } = useAppSwitcher()
  const { flashListRefs, tabPreviews } = useAppSwitcherContext()
  const insets = useSafeAreaInsets()
  const miniPlayerHeight = useBibleAudioMiniPlayerHeight()
  const theme = useTheme()

  // Track visible indices for virtualization detection
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<GridCell>[] }) => {
      const indices = viewableItems.flatMap(({ item }) => item?.tabIndex ?? [])
      tabPreviews.setVisibleIndices(indices)
    },
    [tabPreviews]
  )

  // Create and register FlashList ref for this group
  const flashListRef = useRef<FlashListRef<GridCell>>(null)
  useEffect(() => {
    if (isBuffered) {
      flashListRefs.registerRef(group.id, flashListRef)
    }
  }, [isBuffered, group.id, flashListRefs, flashListRef])

  const handleCreateTab = () => {
    const newTabId = `new-${Date.now()}`
    addTabToGroup({
      groupId: group.id,
      tab: {
        id: newTabId,
        title: t('tabs.new'),
        isRemovable: true,
        type: 'new',
        data: {},
      },
    })
    triggerExpandNewTab(newTabId)
  }

  // Animation d'opacité pour le dernier groupe quand on swipe vers la page de création
  const isLastGroup = index === groupCount - 1
  const pageStart = index * width

  const opacityStyle = useAnimatedStyle(() => {
    if (!isLastGroup) {
      return { opacity: 1 }
    }

    // Diminue l'opacité quand on swipe au-delà de la dernière page
    const opacity = interpolate(
      scrollX.get(),
      [pageStart, pageStart + width],
      [1, 0.3],
      Extrapolation.CLAMP
    )

    return { opacity }
  })

  const contentContainerStyle: ViewStyle = {
    paddingTop: group.isDefault ? SCREEN_MARGIN + insets.top : 0,
    paddingLeft: PADDING_HORIZONTAL + insets.left,
    // Each column of the list holds a preview and its gap: the last column's gap is taken back
    // here, so the previews stand GAP apart and the margins are the same on both sides.
    paddingRight: PADDING_HORIZONTAL - GAP + insets.right,
    // The tab bar holds the small audio player while a passage is loaded.
    paddingBottom: TAB_ICON_SIZE + miniPlayerHeight + 60,
  }

  const cells = useGridCells(group)

  const renderActiveItem = ({
    item: { tabIndex, frame },
    index: i,
  }: ListRenderItemInfo<GridCell>) => {
    const tabAtom = tabIndex === undefined ? undefined : tabsAtoms[tabIndex]
    if (tabIndex === undefined || !tabAtom) return <EmptyCell part={frame} />
    return (
      <TabPreview
        index={tabIndex}
        tabAtom={tabAtom}
        groupId={group.id}
        frame={frame}
        firstTabAtom={frame && tabsAtoms[frame.firstTabIndex]}
        style={{ marginRight: (i + 1) % TABS_PER_ROW ? GAP : 0 }}
      />
    )
  }

  const renderStaticItem = ({
    item: { tabIndex, frame },
    index: i,
  }: ListRenderItemInfo<GridCell>) => {
    const tab = tabIndex === undefined ? undefined : group.tabs[tabIndex]
    if (tabIndex === undefined || !tab) return <EmptyCell part={frame} />
    return (
      <StaticTabPreview
        tab={tab}
        index={tabIndex}
        frame={frame}
        frameTitle={frame && group.tabs[frame.firstTabIndex]?.title}
        style={{ marginRight: (i + 1) % TABS_PER_ROW ? GAP : 0 }}
      />
    )
  }

  const keyExtractor = ({ key }: GridCell) => key
  const getItemType = ({ tabIndex }: GridCell) => (tabIndex === undefined ? 'empty' : 'tab')

  const ListHeaderComponentActive = <GroupHeader group={group} />

  const ListHeaderComponentStatic = <GroupHeader group={group} skipExiting />

  // Empty state for non-default groups with no tabs
  if (group.tabs?.length === 0) {
    return (
      <AnimatedBox
        className="overflow-hidden border-continuous flex-none bg-canvas z-[2]"
        style={[
          // Centred beside a side safe area, as the tab bar's group button is.
          { width, paddingLeft: insets.left, paddingRight: insets.right },
          opacityStyle,
        ]}
      >
        <FadingBox
          className="overflow-hidden border-continuous flex-[1]"
          keyProp={group.id}
          direction="bottom"
          skipEntering={false}
        >
          <Box className="overflow-hidden border-continuous flex-[1] items-center justify-center">
            <Image
              source={require('~assets/images/tabs.svg')}
              style={{ width: 150, height: 150, opacity: 0.3 }}
              tintColor={theme.colors.tertiary}
            />
            <TouchableOpacity accessibilityRole="button" onPress={handleCreateTab}>
              <Box className="overflow-hidden border-continuous bg-primary py-[12px] px-[20px] rounded-full flex-row items-center justify-center">
                <FeatherIcon name="plus" color="white" size={20} />
                <Text className="text-[white] ml-[8px] font-bold">{t('tabs.create')}</Text>
              </Box>
            </TouchableOpacity>
          </Box>
        </FadingBox>
      </AnimatedBox>
    )
  }

  // Pour les groupes non-bufferises: rendu statique avec group.tabs
  // (groupes bufferises = actif + adjacents gauche/droite)
  if (!isBuffered) {
    return (
      <AnimatedBox
        className="overflow-hidden border-continuous flex-none bg-canvas"
        style={[{ width }, opacityStyle]}
      >
        <FlashList
          data={cells}
          extraData={group.tabs}
          numColumns={TABS_PER_ROW}
          keyExtractor={keyExtractor}
          getItemType={getItemType}
          renderItem={renderStaticItem}
          ListHeaderComponent={ListHeaderComponentStatic}
          contentContainerStyle={contentContainerStyle}
          showsVerticalScrollIndicator={false}
        />
      </AnimatedBox>
    )
  }

  // Pour les groupes bufferises: rendu avec atoms (actif + adjacents)
  return (
    <AnimatedBox
      className="overflow-hidden border-continuous flex-none bg-canvas"
      style={[{ width }, opacityStyle]}
    >
      <FlashList
        ref={flashListRef}
        data={cells}
        extraData={tabsAtoms}
        numColumns={TABS_PER_ROW}
        keyExtractor={keyExtractor}
        getItemType={getItemType}
        renderItem={renderActiveItem}
        ListHeaderComponent={ListHeaderComponentActive}
        contentContainerStyle={contentContainerStyle}
        showsVerticalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
      />
    </AnimatedBox>
  )
}

TabGroupPage.displayName = 'TabGroupPage'

export default TabGroupPage
