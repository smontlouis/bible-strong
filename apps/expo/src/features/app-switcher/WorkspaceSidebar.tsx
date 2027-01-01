import SidebarAccountCard from './SidebarAccountCard'
import { useTopBarArea } from '~helpers/useTopBarArea'
import BibleAudioMiniPlayer from '~features/bible-audio/ui/BibleAudioMiniPlayer'
import { resolveUniverseColors } from '~themes/universeColors'
import {
  SidebarDragProvider,
  SidebarDragGroup,
  SidebarDragGroupHandle,
  SidebarDragTab,
} from './SidebarDragDrop'
import { getSpokenTabTitle } from './utils/spokenTabTitle'
import { useCloseWorkspaceTab } from './utils/useCloseWorkspaceTab'
import { resolveThemeColor, colorWithOpacity } from '~themes/colorValues'
import { useTheme as useStylingTheme } from '~themes/ThemeProvider'
import { useAtom, useAtomValue, useSetAtom } from 'jotai/react'
import { collapsedWorkspaceGroupsAtom } from '~state/workspacePreferences'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, ScrollView, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { SheetRef } from '~common/sheet'
import Box, { HStack, TouchableBox } from '~common/ui/Box'
import BrandMark from '~common/ui/BrandMark'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import SidebarHoverActions from '~common/ui/HoverActionsRow'
import Color from 'color'
import generateUUID from '~helpers/generateUUID'
import useCurrentThemeSelector from '~helpers/useCurrentThemeSelector'
import { useCreateGroup, useSwitchGroup, useUpdateGroup } from '~state/tabGroups'
import {
  activeGroupIdAtom,
  activeTabIdAtom,
  activeTabIndexAtom,
  appSwitcherModeAtom,
  cachedTabIdsAtom,
  enlargedTabIdAtom,
  MAX_TAB_GROUPS,
  sideBySideTabsAtom,
  tabGroupsAtom,
  type TabGroup,
  type TabItem,
} from '~state/tabs'
import EditGroupModal from './BottomTabBar/EditGroupModal'
import NewsMessagePeek from '~features/news/NewsMessagePeek'
import GroupActionsPopover from '~features/app-switcher/BottomTabBar/GroupActionsPopover'
import ViewGroupsModal from './BottomTabBar/ViewGroupsModal'
import TabIcon, { tabIconColorConfig } from './utils/getIconByTabType'
import SidebarTabMenu from './SidebarTabMenu'
import { getRowTabIds, getSidebarRows } from '~state/tabTables'
import { useOpenInNewTab } from './utils/useOpenInNewTab'
import { shortcutTitle } from '~features/keyboard-shortcuts/shortcutTitle'
import { floatingShadow, radii } from '~common/ui/surfaces'
import { useWorkspaceSidebarWidth, workspaceSidebarVariant } from './utils/useResponsiveWorkspace'
import { sidebarDragRegion, useWindowControlsStripHeight, useWindowMaterial } from './windowChrome'
import { IS_DESKTOP } from '~desktop/isDesktop'

const sidebarFrameClassName = {
  inset: 'bg-canvas',
  floating: 'bg-surface-raised',
  sidebar: 'bg-canvas border-separator',
}[workspaceSidebarVariant]
interface WorkspaceSidebarProps {
  /** Beside the page, not over it. */
  docked: boolean
  onSelectContent?: () => void
  /** Runs before the sidebar opens a page of its own, such as one from the account menu. */
  onNavigate?: () => void
  activePage?: 'home' | 'settings' | null
  isContentActive?: boolean
  /** Leaves the background music out of the small player: the page has its own button for it. */
  hideMusic?: boolean
  /** The sidebar has its own button to hide, beside the brand (the web laid out as windows). */
  onHide?: () => void
  openHome: () => void
  openMenu: () => void
}

const rowHeight = Platform.OS === 'web' ? 32 : 44
/** Tabs side by side: their names take two lines. */
const tableRowHeight = 46

/** The names of Tabs side by side, a Bible without its version unless two would read the same. */
const nameRowTabs = (tabs: TabItem[], commentaries: string) => {
  const short = tabs.map(tab =>
    tab.type === 'bible'
      ? tab.title.replace(/ - [^-]+$/, '')
      : // Named after its verse, it would read as one more text.
        tab.type === 'commentary'
        ? commentaries
        : tab.title
  )
  return tabs.map((tab, i) => (short.indexOf(short[i]) < i ? tab.title : short[i]))
}
const getLabelColor = (colorScheme: string) => (colorScheme === 'dark' ? '#e3e3e3' : '#3c4043')

/** A row above the tabs that opens a page of the app. */
const SidebarPageRow = ({
  icon,
  label,
  selected = false,
  onPress,
}: {
  icon: 'home' | 'search'
  label: string
  selected?: boolean
  onPress: () => void
}) => {
  const theme = useStylingTheme()
  const { colorScheme } = useCurrentThemeSelector()
  const labelColor = getLabelColor(colorScheme)
  return (
    <SidebarHoverActions showOnTouch={false}>
      {showActions => (
        // The open page is filled with the surface; a hovered one is tinted.
        <HStack
          className="border-continuous overflow-visible items-center rounded-[8px]"
          style={{
            backgroundColor: colorWithOpacity(
              resolveThemeColor(theme, selected ? 'surface' : showActions ? 'default' : undefined),
              !selected && showActions ? 0.05 : undefined
            ),
          }}
        >
          <TouchableBox
            className="overflow-hidden border-continuous flex-[1] flex-row items-center px-[8px]"
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            style={{ minHeight: rowHeight }}
          >
            <Box
              className="w-[20px] h-[20px] rounded-[4px] items-center justify-center shrink-0"
              style={{ backgroundColor: colorWithOpacity(labelColor, 0.12) }}
            >
              <FeatherIcon name={icon} size={12} color={labelColor} />
            </Box>
            <Text
              className="ml-[8px] flex-[1] text-[13px]"
              style={{ color: labelColor }}
              numberOfLines={1}
            >
              {label}
            </Text>
          </TouchableBox>
        </HStack>
      )}
    </SidebarHoverActions>
  )
}

const WorkspaceSidebar = ({
  docked,
  openHome,
  openMenu,
  activePage,
  isContentActive = true,
  hideMusic,
  onHide,
  onSelectContent,
  onNavigate,
}: WorkspaceSidebarProps) => {
  const stylingTheme = useStylingTheme()

  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const topBar = useTopBarArea()
  // The desktop app on macOS sets its window buttons over the sidebar's top.
  const windowControlsStripHeight = useWindowControlsStripHeight()
  // Docked, the sidebar lets the shell's tinted material through; over the page it stays opaque.
  const seeThrough = useWindowMaterial() && docked
  const sidebarWidth = useWorkspaceSidebarWidth()
  const { colorScheme } = useCurrentThemeSelector()
  const labelStyle = { color: getLabelColor(colorScheme) }
  const actionSize = Platform.OS === 'web' ? 28 : 44
  const createHeight = Platform.OS === 'web' ? 36 : 44
  const groups = useAtomValue(tabGroupsAtom)
  const activeGroupId = useAtomValue(activeGroupIdAtom)
  const activeTabId = useAtomValue(activeTabIdAtom)
  const showsTables = useAtomValue(sideBySideTabsAtom) && Platform.OS === 'web'
  const recentTabIds = useAtomValue(cachedTabIdsAtom)
  const switchGroup = useSwitchGroup()
  const createGroup = useCreateGroup()
  const updateGroup = useUpdateGroup()
  const setActiveIndex = useSetAtom(activeTabIndexAtom)
  const setEnlargedTab = useSetAtom(enlargedTabIdAtom)
  const setMode = useSetAtom(appSwitcherModeAtom)
  const openInNewTab = useOpenInNewTab()
  const [collapsedGroups, setCollapsedGroups] = useAtom(collapsedWorkspaceGroupsAtom)
  const [editingGroup, setEditingGroup] = useState<TabGroup | null>(null)
  const editRef = useRef<SheetRef>(null)
  const createRef = useRef<SheetRef>(null)
  const viewGroupsRef = useRef<SheetRef>(null)

  useEffect(() => {
    if (editingGroup) editRef.current?.present()
  }, [editingGroup])

  const selectTab = (groupId: string, index: number) => {
    switchGroup(groupId)
    setActiveIndex(index)
    // The whole row comes back, with the Tabs beside the one shown alone.
    setEnlargedTab(null)
    setMode('view')
    onSelectContent?.()
  }

  const closeTab = useCloseWorkspaceTab()

  const addTab = () => openInNewTab(undefined, { autoRedirect: true })

  // As the phone's bottom bar does: back to the group's search tab, or a new one.
  const openSearch = () => {
    const group = groups.find(candidate => candidate.id === activeGroupId)
    const searchIndex = group?.tabs.findIndex(tab => tab.type === 'search') ?? -1
    if (group && searchIndex >= 0) {
      selectTab(group.id, searchIndex)
      return
    }
    onNavigate?.()
    openInNewTab(
      {
        id: generateUUID(),
        title: t('tabs.search'),
        isRemovable: true,
        type: 'search',
        data: { searchValue: '' },
      },
      { autoRedirect: true }
    )
  }

  return (
    <SidebarDragProvider
      onExpandGroup={id => setCollapsedGroups(current => current.filter(groupId => groupId !== id))}
    >
      {(previewGroups, foldGroups, scrollProps) => (
        <Box
          className={`flex-1 min-h-0 border-continuous overflow-hidden ${sidebarFrameClassName}`}
          style={{
            // The docked sidebar is set off from the page by a hairline.
            borderRightWidth: workspaceSidebarVariant === 'sidebar' ? StyleSheet.hairlineWidth : 0,
            ...(seeThrough ? { backgroundColor: 'transparent' } : {}),
            paddingTop: topBar.top,
            paddingBottom: insets.bottom,
            // Keep the rows clear of a landscape iPhone's camera.
            paddingLeft: insets.left,
            ...(workspaceSidebarVariant === 'floating'
              ? { borderRadius: radii.control, ...floatingShadow }
              : { width: sidebarWidth }),
          }}
        >
          {IS_DESKTOP ? (
            // The window, the Dock and the menu bar name the desktop app, and Home is the first
            // row. On macOS this strip holds the window buttons and drags the window.
            windowControlsStripHeight ? (
              <Box style={{ height: windowControlsStripHeight }} dataSet={sidebarDragRegion} />
            ) : null
          ) : (
            <HStack className="overflow-hidden border-continuous items-center pl-[20px] pr-[8px] py-[10px]">
              <TouchableBox
                className="flex-1 flex-row items-center min-h-[40px]"
                onPress={openHome}
                accessibilityRole="button"
                accessibilityLabel={`Bible Strong — ${t('accessibility.home')}`}
              >
                <BrandMark size={24} />
                <Text className="flex-1 ml-[6px] font-semibold text-[15px]">Bible Strong</Text>
              </TouchableBox>
              {onHide && (
                <TouchableBox
                  testID="workspace-sidebar-toggle"
                  className="w-[32px] h-[32px] mr-[4px] rounded-[8px] items-center justify-center hover:bg-light-grey"
                  onPress={onHide}
                  ref={shortcutTitle('sidebar', t('workspace.hideSidebar'))}
                  accessibilityRole="button"
                  accessibilityLabel={t('workspace.hideSidebar')}
                >
                  <FeatherIcon name="sidebar" size={16} color="grey" />
                </TouchableBox>
              )}
            </HStack>
          )}
          {/* A desktop scrollbar would take its width from the right margin of the rows only. */}
          <ScrollView
            {...scrollProps}
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={Platform.OS !== 'web'}
            contentContainerStyle={{
              paddingHorizontal: 12,
              // Without the brand row or the window buttons' strip above, the rows keep off the top.
              paddingTop: IS_DESKTOP && !windowControlsStripHeight ? 8 : 0,
              paddingBottom: 8,
              gap: 8,
            }}
          >
            {[
              ...(previewGroups ?? groups).filter(group => group.isDefault),
              ...(previewGroups ?? groups).filter(group => !group.isDefault),
            ].map(group => {
              const collapsed =
                !group.isDefault && (collapsedGroups.includes(group.id) || foldGroups)
              const groupColor = group.color || '#64748b'
              const groupBackground = resolveThemeColor(stylingTheme, groupColor)!
              const groupTextColor =
                Color(groupBackground).contrast(Color('#202124')) >=
                Color(groupBackground).contrast(Color('#ffffff'))
                  ? '#202124'
                  : '#ffffff'
              return (
                <SidebarDragGroup key={group.id} groupId={group.id} isDefault={group.isDefault}>
                  <Box className="overflow-visible border-continuous gap-[4px]">
                    {!group.isDefault && (
                      <SidebarDragGroupHandle groupId={group.id}>
                        <SidebarHoverActions>
                          {showActions => (
                            <HStack
                              className="border-continuous overflow-visible rounded-[8px] items-center"
                              style={{
                                backgroundColor: resolveThemeColor(stylingTheme, groupColor),
                              }}
                            >
                              <TouchableBox
                                className="overflow-hidden border-continuous flex-row flex-[1] items-center pl-[8px]"
                                onPress={() =>
                                  setCollapsedGroups(current =>
                                    collapsed
                                      ? current.filter(id => id !== group.id)
                                      : [...current, group.id]
                                  )
                                }
                                accessibilityRole="button"
                                accessibilityLabel={group.name}
                                accessibilityState={{ expanded: !collapsed }}
                                style={{ minHeight: rowHeight }}
                              >
                                <Text
                                  className="flex-[1] text-[12px] font-normal"
                                  numberOfLines={1}
                                  style={{
                                    color:
                                      resolveThemeColor(stylingTheme, groupTextColor) ||
                                      stylingTheme.colors.default,
                                  }}
                                >
                                  {group.name}
                                </Text>
                              </TouchableBox>
                              <GroupActionsPopover
                                group={group}
                                triggerStyle={{ opacity: showActions ? 1 : 0 }}
                                accessibilityLabel={t('workspace.groupActions', {
                                  name: group.name,
                                })}
                                onCreateGroup={() => createRef.current?.present()}
                                onGroupCreated={onSelectContent}
                                onEditGroup={() => setEditingGroup(group)}
                                onViewGroups={() => viewGroupsRef.current?.present()}
                              >
                                <Box
                                  className="overflow-hidden border-continuous items-center justify-center"
                                  style={{ width: actionSize, height: rowHeight }}
                                >
                                  <FeatherIcon
                                    name="more-horizontal"
                                    size={15}
                                    color={groupTextColor}
                                  />
                                </Box>
                              </GroupActionsPopover>
                              <TouchableBox
                                className="overflow-hidden border-continuous items-center justify-center"
                                onPress={() =>
                                  setCollapsedGroups(current =>
                                    collapsed
                                      ? current.filter(id => id !== group.id)
                                      : [...current, group.id]
                                  )
                                }
                                accessibilityRole="button"
                                accessibilityLabel={group.name}
                                accessibilityState={{ expanded: !collapsed }}
                                dataSet={{
                                  title: t(collapsed ? 'tabs.unfoldGroup' : 'tabs.foldGroup'),
                                }}
                                style={{ width: actionSize, height: rowHeight }}
                              >
                                <FeatherIcon
                                  name={collapsed ? 'chevron-down' : 'chevron-up'}
                                  size={14}
                                  color={groupTextColor}
                                />
                              </TouchableBox>
                            </HStack>
                          )}
                        </SidebarHoverActions>
                      </SidebarDragGroupHandle>
                    )}
                    {!collapsed && (
                      <Box
                        className="overflow-visible border-continuous gap-[0px]"
                        style={{
                          paddingLeft: group.isDefault ? 0 : 4,
                          marginLeft: group.isDefault ? 0 : 4,
                          borderLeftWidth: group.isDefault ? 0 : 2,
                          borderColor: resolveThemeColor(stylingTheme, groupColor),
                        }}
                      >
                        {group.isDefault && (
                          <SidebarPageRow
                            icon="home"
                            label={t('accessibility.home')}
                            selected={activePage === 'home'}
                            onPress={openHome}
                          />
                        )}
                        {/* The web searches from its home and with ⌘K. */}
                        {group.isDefault && Platform.OS !== 'web' && (
                          <SidebarPageRow
                            icon="search"
                            label={t('Rechercher')}
                            onPress={openSearch}
                          />
                        )}
                        {(showsTables ? getSidebarRows(group) : group.tabs.map(tab => tab.id)).map(
                          rowId => {
                            const rowIds = showsTables ? getRowTabIds(group, rowId) : [rowId]
                            const rowTabs = rowIds.flatMap(
                              id => group.tabs.find(tab => tab.id === id) ?? []
                            )
                            if (!rowTabs.length) return null
                            const isTable = rowTabs.length > 1
                            const selected =
                              isContentActive &&
                              group.id === activeGroupId &&
                              rowIds.includes(activeTabId)
                            // Tabs side by side come back as they were left.
                            const tab =
                              rowTabs.find(({ id }) => id === activeTabId) ??
                              recentTabIds.flatMap(
                                id => rowTabs.find(candidate => candidate.id === id) ?? []
                              )[0] ??
                              rowTabs[0]
                            const names = isTable
                              ? nameRowTabs(rowTabs, t('Commentaires'))
                              : [getSpokenTabTitle(tab, t)]
                            const label = names.join(' + ')
                            return (
                              <SidebarDragTab
                                key={rowId}
                                groupId={group.id}
                                tabId={rowId}
                                title={label}
                              >
                                <SidebarHoverActions showOnTouch={false}>
                                  {showActions => (
                                    <HStack
                                      className="border-continuous overflow-visible items-center rounded-[8px]"
                                      style={{
                                        backgroundColor: colorWithOpacity(
                                          resolveThemeColor(
                                            stylingTheme,
                                            selected
                                              ? 'surface'
                                              : showActions
                                                ? 'default'
                                                : undefined
                                          ),
                                          !selected && showActions ? 0.05 : undefined
                                        ),
                                      }}
                                    >
                                      <TouchableBox
                                        className="overflow-hidden border-continuous flex-[1] flex-row items-center px-[8px]"
                                        onPress={() =>
                                          selectTab(
                                            group.id,
                                            group.tabs.findIndex(({ id }) => id === tab.id)
                                          )
                                        }
                                        accessibilityRole="button"
                                        accessibilityLabel={label}
                                        accessibilityState={{ selected }}
                                        style={{ minHeight: isTable ? tableRowHeight : rowHeight }}
                                      >
                                        {rowTabs.slice(0, 4).map(({ id, type }, index) => (
                                          <Box
                                            key={id}
                                            className="w-[20px] h-[20px] rounded-[4px] items-center justify-center shrink-0"
                                            style={{
                                              backgroundColor: resolveUniverseColors(
                                                stylingTheme.colors,
                                                type
                                              ).background,
                                              // One over the other, each cut out of the row's ground.
                                              ...(index > 0 && { marginLeft: -9 }),
                                              ...(isTable && {
                                                backgroundColor: resolveThemeColor(
                                                  stylingTheme,
                                                  selected ? 'surface' : 'canvas'
                                                ),
                                                backgroundImage: `linear-gradient(${resolveUniverseColors(stylingTheme.colors, type).background}, ${resolveUniverseColors(stylingTheme.colors, type).background})`,
                                                outlineStyle: 'solid',
                                                outlineWidth: 2,
                                                outlineColor: resolveThemeColor(
                                                  stylingTheme,
                                                  selected ? 'surface' : 'canvas'
                                                ),
                                              }),
                                            }}
                                          >
                                            <TabIcon
                                              type={type}
                                              size={12}
                                              color={resolveThemeColor(
                                                stylingTheme,
                                                tabIconColorConfig[type] || 'grey'
                                              )}
                                            />
                                          </Box>
                                        ))}
                                        <Box className="ml-[8px] flex-[1] min-w-0">
                                          <Text
                                            className="text-[13px]"
                                            style={labelStyle}
                                            numberOfLines={1}
                                          >
                                            {names[0]}
                                          </Text>
                                          {isTable && (
                                            <Text
                                              className="text-[11.5px] leading-[15px] text-grey"
                                              numberOfLines={1}
                                            >
                                              {t('tabs.with', {
                                                titles: names.slice(1).join(', '),
                                              })}
                                            </Text>
                                          )}
                                        </Box>
                                      </TouchableBox>
                                      <SidebarTabMenu
                                        tabId={tab.id}
                                        rowTabIds={isTable ? rowIds : undefined}
                                        title={isTable ? label : tab.title}
                                        shown={selected || showActions}
                                        onOpened={onSelectContent}
                                      >
                                        <Box
                                          className="items-center justify-center"
                                          style={{ width: 24, height: rowHeight }}
                                        >
                                          <FeatherIcon
                                            name="more-horizontal"
                                            size={14}
                                            color="grey"
                                          />
                                        </Box>
                                      </SidebarTabMenu>
                                      {tab.isRemovable && !isTable && (
                                        <TouchableBox
                                          className="overflow-hidden border-continuous items-center justify-center"
                                          style={[
                                            { width: actionSize, height: rowHeight },
                                            { opacity: selected || showActions ? 1 : 0 },
                                          ]}
                                          onPress={() => closeTab(group, tab.id)}
                                          // The shortcut closes the active tab only.
                                          ref={shortcutTitle(
                                            'closeTab',
                                            t('workspace.closeTab', { title: tab.title }),
                                            selected
                                          )}
                                          disabled={!selected && !showActions}
                                          accessibilityRole="button"
                                          accessibilityLabel={t('workspace.closeTab', {
                                            title: tab.title,
                                          })}
                                        >
                                          <FeatherIcon name="x" size={14} color="grey" />
                                        </TouchableBox>
                                      )}
                                    </HStack>
                                  )}
                                </SidebarHoverActions>
                              </SidebarDragTab>
                            )
                          }
                        )}
                        {group.tabs.length === 0 && !group.isDefault && (
                          <TouchableBox
                            className="overflow-hidden border-continuous justify-center px-[8px]"
                            onPress={() =>
                              openInNewTab(undefined, { autoRedirect: true, groupId: group.id })
                            }
                            accessibilityRole="button"
                            style={{ minHeight: rowHeight }}
                          >
                            <Text className="text-[12px] text-grey">{t('tabs.create')}</Text>
                          </TouchableBox>
                        )}
                      </Box>
                    )}
                  </Box>
                </SidebarDragGroup>
              )
            })}
          </ScrollView>
          <Box className="border-continuous overflow-hidden px-[12px] pt-[8px] pb-[8px] gap-[4px]">
            {showsTables ? (
              <HStack className="gap-[6px]" testID="workspace-create-actions">
                <TouchableBox
                  className="flex-1 flex-row items-center justify-center gap-[6px] rounded-full bg-surface hover:bg-light-grey"
                  style={{ minHeight: createHeight }}
                  onPress={addTab}
                  ref={shortcutTitle('newTab', t('tabs.new'))}
                  accessibilityRole="button"
                  accessibilityLabel={t('tabs.new')}
                >
                  <FeatherIcon name="plus" size={16} color="grey" />
                  <Text className="text-[13px]" style={labelStyle}>
                    {t('tabs.new')}
                  </Text>
                </TouchableBox>
                <TouchableBox
                  className="items-center justify-center rounded-full bg-surface hover:bg-light-grey"
                  style={{
                    width: createHeight,
                    height: createHeight,
                    opacity: groups.length >= MAX_TAB_GROUPS ? 0.4 : 1,
                  }}
                  onPress={() => createRef.current?.present()}
                  disabled={groups.length >= MAX_TAB_GROUPS}
                  accessibilityRole="button"
                  accessibilityLabel={t('tabs.newGroup')}
                  accessibilityState={{ disabled: groups.length >= MAX_TAB_GROUPS }}
                >
                  <FeatherIcon name="folder-plus" size={16} color="grey" />
                </TouchableBox>
              </HStack>
            ) : (
              <HStack
                className="bg-surface rounded-full items-center overflow-hidden"
                testID="workspace-create-actions"
              >
                <TouchableBox
                  className="flex-1 flex-row items-center justify-center gap-[6px] hover:bg-canvas"
                  style={{ minHeight: createHeight }}
                  onPress={addTab}
                  ref={shortcutTitle('newTab', t('tabs.new'))}
                  accessibilityRole="button"
                  accessibilityLabel={t('tabs.new')}
                >
                  <FeatherIcon name="plus" size={16} color="grey" />
                  <Text className="text-[13px]" style={labelStyle}>
                    {t('workspace.newTabShort')}
                  </Text>
                </TouchableBox>
                <Box className="w-px h-[20px] bg-separator" />
                <TouchableBox
                  className="flex-1 flex-row items-center justify-center gap-[6px] hover:bg-canvas"
                  onPress={() => createRef.current?.present()}
                  disabled={groups.length >= MAX_TAB_GROUPS}
                  accessibilityRole="button"
                  accessibilityLabel={t('tabs.newGroup')}
                  accessibilityState={{ disabled: groups.length >= MAX_TAB_GROUPS }}
                  style={{
                    minHeight: createHeight,
                    opacity: groups.length >= MAX_TAB_GROUPS ? 0.4 : 1,
                  }}
                >
                  <FeatherIcon name="folder-plus" size={16} color="grey" />
                  <Text className="text-[13px]" style={labelStyle}>
                    {t('workspace.newGroupShort')}
                  </Text>
                </TouchableBox>
              </HStack>
            )}
            <NewsMessagePeek style={{ marginTop: 4 }} />
            <BibleAudioMiniPlayer variant="card" className="mt-[4px]" hideMusic={hideMusic} />
            <Box className="mt-[4px]">
              <SidebarAccountCard openSettings={openMenu} onNavigate={onNavigate} />
            </Box>
          </Box>
          <EditGroupModal
            sheetRef={editRef}
            onClose={() => setEditingGroup(null)}
            initialName={editingGroup?.name}
            initialColor={editingGroup?.color}
            onSave={data => {
              if (editingGroup) updateGroup({ groupId: editingGroup.id, ...data })
            }}
          />
          <EditGroupModal
            sheetRef={createRef}
            title={t('tabs.newGroupTitle')}
            onSave={data => {
              const id = createGroup(data)
              if (id) selectTab(id, 0)
            }}
          />
          <ViewGroupsModal sheetRef={viewGroupsRef} />
        </Box>
      )}
    </SidebarDragProvider>
  )
}

export default WorkspaceSidebar
