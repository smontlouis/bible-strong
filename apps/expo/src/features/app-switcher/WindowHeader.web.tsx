import { useState, type ComponentProps, type ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router'
import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { useStore as useReduxStore } from 'react-redux'
import { useGoBack } from '~common/Back'
import Box, { HStack, TouchableBox } from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import { FeatherIcon } from '~common/ui/Icon'
import { MenuView } from '~common/ui/MenuView'
import Text from '~common/ui/Text'
import { WindowHeaderContext } from '~common/ui/windowHeaderContext'
import type { RootState } from '~redux/modules/reducer'
import {
  activeGroupAtom,
  activeTabTableAtom,
  addNewTabBesideAtom,
  behindEnlargedAtom,
  enlargedTabIdAtom,
  canAddBesideAtom,
  keepTabAtom,
  putTabAwayAtom,
  selectTabAtom,
  sideBySideTabsAtom,
  tabColumnsAtom,
  tabsAtom,
  tabWindowsAtom,
  type TabItem,
} from '~state/tabs'
import { getTableTabIds } from '~state/tabTables'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors, type UniverseItem } from '~themes/universeColors'
import { useHeaderSurface } from './headerSurface'
import HeaderTabActions from './HeaderTabActions'
import { useSharedColumnWidth } from './tabColumnWidth'
import { useTabLayoutActions } from './useTabLayoutActions'
import { useTabList } from './useTabList'
import { createRouteTab, createShownTextTab, findSameTab, nameTab } from './routeTab'
import TabIcon from './utils/getIconByTabType'
import { useCloseWorkspaceTab } from './utils/useCloseWorkspaceTab'
import { useLeaveTable } from './utils/useLeaveTable'
import { useResponsiveWorkspace } from './utils/useResponsiveWorkspace'
import type { WindowHeaderProps, WindowHeaderRowProps } from './WindowHeader'
import { windowDragRegion } from './windowChrome'
import { useWorkspaceHeaderInset } from './workspaceHeaderInset'

export const useWindowHeader = () => {
  const surface = useHeaderSurface()
  const isWide = useResponsiveWorkspace()
  return useAtomValue(sideBySideTabsAtom) && isWide && surface !== null
}

type FeatherName = ComponentProps<typeof FeatherIcon>['name']
type PageMark = { universe: UniverseItem; tab?: TabItem['type']; icon?: FeatherName }

/** The icon of a page that is not a Tab, by the first part of its path. */
const PAGE_MARKS: Record<string, PageMark> = {
  strong: { universe: 'strong', tab: 'strong' },
  lexique: { universe: 'strong', tab: 'strong' },
  concordance: { universe: 'strong', tab: 'strong' },
  'concordance-by-book': { universe: 'strong', tab: 'strong' },
  note: { universe: 'notes', tab: 'notes' },
  'bible-verse-notes': { universe: 'notes', tab: 'notes' },
  'edit-study': { universe: 'study', tab: 'study' },
  studies: { universe: 'study', tab: 'study' },
  bible: { universe: 'bible', tab: 'bible' },
  'bible-view': { universe: 'bible', tab: 'bible' },
  pericope: { universe: 'bible', tab: 'bible' },
  'book-genre': { universe: 'bible', tab: 'bible' },
  commentary: { universe: 'commentary', tab: 'commentary' },
  'commentary-chapter': { universe: 'commentary', tab: 'commentary' },
  'commentary-entry': { universe: 'commentary', tab: 'commentary' },
  'commentary-library': { universe: 'commentary', tab: 'commentary' },
  dictionary: { universe: 'dictionary', tab: 'dictionary' },
  dictionnaire: { universe: 'dictionary', tab: 'dictionary' },
  'dictionnary-detail': { universe: 'dictionary', tab: 'dictionary' },
  nave: { universe: 'nave', tab: 'nave' },
  'nave-detail': { universe: 'nave', tab: 'nave' },
  timeline: { universe: 'timeline', tab: 'timeline' },
  'timeline-home': { universe: 'timeline', tab: 'timeline' },
  'timeline-search': { universe: 'timeline', tab: 'timeline' },
  event: { universe: 'timeline', tab: 'timeline' },
  plan: { universe: 'plan', tab: 'plan' },
  plans: { universe: 'plan', tab: 'plan' },
  'plan-entity': { universe: 'plan', tab: 'plan' },
  highlights: { universe: 'highlights', icon: 'edit-3' },
  bookmarks: { universe: 'bookmarks', icon: 'bookmark' },
  tags: { universe: 'tags', icon: 'tag' },
  tag: { universe: 'tags', icon: 'tag' },
  link: { universe: 'links', icon: 'link' },
  'bible-verse-links': { universe: 'links', icon: 'link' },
  'entity-relations': { universe: 'references', icon: 'git-merge' },
  'passage-media': { universe: 'video', icon: 'film' },
  'passage-media-list': { universe: 'video', icon: 'film' },
  'passage-media-player': { universe: 'video', icon: 'film' },
  history: { universe: 'default', icon: 'clock' },
  downloads: { universe: 'default', icon: 'download' },
}

const getRouteMark = (pathname: string, resourceType: unknown): PageMark | undefined =>
  pathname === '/passage-resources' && resourceType === 'compare'
    ? { universe: 'compare', tab: 'compare' }
    : pathname === '/passage-resources' && resourceType === 'commentary'
      ? PAGE_MARKS.commentary
      : PAGE_MARKS[pathname.split('/')[1]]

/** The square that tells what a Tab or a page is, as in the sidebar. */
export function TabMark({ type, size = 20 }: { type: TabItem['type']; size?: number }) {
  return <Mark mark={{ universe: type, tab: type }} size={size} />
}

function Mark({ mark, size = 20 }: { mark: PageMark; size?: number }) {
  const theme = useTheme()
  const { foreground, background } = resolveUniverseColors(theme.colors, mark.universe)
  const iconSize = Math.round(size * 0.6)
  return (
    <Box
      className="items-center justify-center shrink-0 rounded-[4px]"
      style={{ width: size, height: size, backgroundColor: background }}
    >
      {mark.tab ? (
        <TabIcon type={mark.tab} size={iconSize} color={foreground} />
      ) : (
        <FeatherIcon name={mark.icon!} size={iconSize} color={foreground} />
      )}
    </Box>
  )
}

const HEADER_BUTTON = 'items-center justify-center w-[32px] h-[32px] rounded-[8px]'

function CloseButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableBox
      testID="window-close"
      className={twMerge(HEADER_BUTTON, 'hover:bg-light-grey')}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
    >
      <FeatherIcon name="x" size={18} color="grey" />
    </TouchableBox>
  )
}

/** Makes a Tab of what the panel shows, beside the text. Already one, it goes to it. */
function KeepButton({ text }: Pick<WindowHeaderRowProps, 'text'>) {
  const { t } = useTranslation()
  const router = useRouter()
  const store = useStore()
  const reduxStore = useReduxStore<RootState>()
  const pathname = usePathname()
  const params = useGlobalSearchParams()
  const tabs = useAtomValue(tabsAtom)
  const tab = text ? createShownTextTab(text) : createRouteTab({ pathname, params })
  if (!tab) return null
  const kept = findSameTab(tabs, tab)
  return (
    <TouchableBox
      className="items-center justify-center h-[30px] px-[12px] mx-[4px] rounded-full bg-light-primary shrink-0"
      accessibilityRole="button"
      onPress={() => {
        if (kept) store.set(selectTabAtom, kept.id)
        else store.set(keepTabAtom, nameTab(tab, reduxStore.getState().user.bible))
        router.dismissTo('/')
      }}
    >
      <Text className="text-[13px] text-link">{t(kept ? 'tabs.seeKept' : 'tabs.keep')}</Text>
    </TouchableBox>
  )
}

/**
 * The cross of a Tab beside others: it leaves the screen and stays in the list. A new Tab, which
 * holds nothing yet, is closed.
 */
function LeaveTableButton({ tabId }: { tabId: string }) {
  const { t } = useTranslation()
  const table = useAtomValue(activeTabTableAtom)
  const group = useAtomValue(activeGroupAtom)
  const leave = useLeaveTable()
  const close = useCloseWorkspaceTab()
  if (!table || !getTableTabIds(table).includes(tabId)) return null
  const isNew = group.tabs.some(tab => tab.id === tabId && tab.type === 'new')
  return (
    <CloseButton
      label={t(isNew ? 'tabs.close' : 'tabs.leaveScreen')}
      onPress={() => (isNew ? close(group, tabId) : leave(tabId))}
    />
  )
}

/** Shown alone, a Tab says so in its header, and brings back those laid beside it from there. */
function ShowOthersButton({ count }: { count: number }) {
  const { t } = useTranslation()
  const enlarge = useSetAtom(enlargedTabIdAtom)
  return (
    <TouchableBox
      testID="tab-show-others"
      className="flex-row items-center h-[30px] gap-[6px] px-[12px] ml-[4px] rounded-full bg-light-primary shrink-0"
      accessibilityRole="button"
      dataSet={{ title: `${t('tabs.showBeside')} (Esc)` }}
      onPress={() => enlarge(null)}
    >
      <FeatherIcon name="minimize-2" size={14} color="primary" />
      <Text className="text-[13px] text-link">{t('tabs.showOthers', { count })}</Text>
    </TouchableBox>
  )
}

/** At the end of the Tabs on screen, a new one goes beside them. */
function AddBesideButton({ tabId }: { tabId: string }) {
  const { t } = useTranslation()
  const columns = useAtomValue(tabColumnsAtom)
  const canAdd = useAtomValue(canAddBesideAtom)
  const isWindow = useAtomValue(tabWindowsAtom).some(candidate => candidate.tabId === tabId)
  const add = useSetAtom(addNewTabBesideAtom)
  const column = columns?.find(candidate => candidate.tabId === tabId)
  const isLast = columns ? !!column && column.end === 1 && column.top === 0 : true
  if (!canAdd || isWindow || !isLast || column?.strip) return null
  return (
    <TouchableBox
      testID="tab-add-beside"
      className={twMerge(HEADER_BUTTON, 'hover:bg-light-grey')}
      accessibilityRole="button"
      accessibilityLabel={t('tabs.newBeside')}
      onPress={() => add()}
    >
      <FeatherIcon name="plus" size={18} color="grey" />
    </TouchableBox>
  )
}

/** The « … » of a Tab whose page has none of its own: what lays it on screen stays in reach. */
function TabMenuButton() {
  const { t } = useTranslation()
  const { actions, run } = useTabLayoutActions()
  if (!actions.length) return null
  return (
    <MenuView
      actions={actions}
      accessibilityLabel={t('accessibility.options')}
      onPressAction={({ nativeEvent }) => run(nativeEvent.event)}
    >
      <Box className={twMerge(HEADER_BUTTON, 'hover:bg-light-grey')}>
        <FeatherIcon name="more-vertical" size={18} />
      </Box>
    </MenuView>
  )
}

/** Puts a Tab that floats away, down to its name at the bottom of the reader. */
function PutAwayButton({ tabId }: { tabId: string }) {
  const { t } = useTranslation()
  const isWindow = useAtomValue(tabWindowsAtom).some(candidate => candidate.tabId === tabId)
  const putAway = useSetAtom(putTabAwayAtom)
  if (!isWindow) return null
  return (
    <TouchableBox
      className={twMerge(HEADER_BUTTON, 'hover:bg-light-grey')}
      accessibilityRole="button"
      accessibilityLabel={t('tabs.putAway')}
      onPress={() => putAway(tabId)}
    >
      <FeatherIcon name="minus" size={18} color="grey" />
    </TouchableBox>
  )
}

/**
 * Whether the name of a list leaves the title after it room to be read, beside the buttons of the
 * header. Otherwise the icon alone stands for it.
 */
const hasListNameRoom = (name: string, width: number, hasChain: boolean) =>
  width >= (hasChain ? 257 : 225) + name.length * 7.5

/** The list a Tab shows an entry of, before its title: « Lexique › Logos ». Pressed, it comes back. */
function ListTrail({
  list,
  mark,
}: {
  list: NonNullable<ReturnType<typeof useTabList>>
  mark: PageMark
}) {
  const width = useSharedColumnWidth()
  const hasChain = mark.tab === 'strong' || mark.tab === 'commentary-resource'
  return (
    <>
      <TouchableBox
        testID="tab-list-trail"
        className="flex-row items-center shrink-0 h-[32px] gap-[8px] px-[6px] ml-[-6px] rounded-[8px] hover:bg-light-grey"
        accessibilityRole="button"
        accessibilityLabel={list.title}
        onPress={list.show}
      >
        <Mark mark={mark} />
        {(width === undefined || hasListNameRoom(list.title, width, hasChain)) && (
          <Text className="text-[14px] text-grey" numberOfLines={1}>
            {list.title}
          </Text>
        )}
      </TouchableBox>
      <FeatherIcon name="chevron-right" size={14} color="grey" />
    </>
  )
}

/**
 * The row of a header laid out as a window's: what it shows at the left, the chain, the « … » and
 * the cross at the right. The web has the browser's own way back: no arrow.
 */
export function WindowHeaderRow({
  children,
  actions,
  hasTabMenu = actions === undefined,
  universe,
  canClose,
  onBack,
  text,
}: WindowHeaderRowProps) {
  const { t } = useTranslation()
  const surface = useHeaderSurface()
  const inset = useWorkspaceHeaderInset()
  const goBack = useGoBack()
  const list = useTabList()
  const tabs = useAtomValue(tabsAtom)
  // The page under the side panel keeps the icon it opened with.
  const pathname = usePathname()
  const { resourceType } = useGlobalSearchParams()
  const [openedMark] = useState(() => getRouteMark(pathname, resourceType))
  const tab = surface?.kind === 'tab' ? tabs.find(({ id }) => id === surface.tabId) : undefined
  const hiddenCount = useAtomValue(behindEnlargedAtom).length
  const isEnlarged = useAtomValue(enlargedTabIdAtom) === tab?.id && hiddenCount > 0
  const mark: PageMark | undefined = tab
    ? { universe: tab.type, tab: tab.type }
    : universe
      ? { universe, tab: universe as TabItem['type'] }
      : openedMark
  return (
    <WindowHeaderContext.Provider value={true}>
      <HStack
        className="items-center w-[100%] gap-[4px] pr-[8px]"
        style={{ minHeight: 54, paddingLeft: inset || 12 }}
        dataSet={{ windowHeader: surface?.kind ?? 'page' }}
      >
        {mark &&
          (list ? (
            <ListTrail list={list} mark={mark} />
          ) : tab && onBack ? (
            <TouchableBox
              className={twMerge(HEADER_BUTTON, 'ml-[-6px] mr-[-2px] hover:bg-light-grey')}
              accessibilityRole="button"
              accessibilityLabel={t('accessibility.back')}
              onPress={onBack}
            >
              <Mark mark={mark} />
            </TouchableBox>
          ) : (
            <Mark mark={mark} />
          ))}
        <HStack className="flex-1 min-w-0 items-center overflow-hidden pl-[4px]">{children}</HStack>
        <HeaderTabActions />
        {(!!actions || (hasTabMenu && !!tab)) && (
          <HStack className="items-center shrink-0" dataSet={{ windowHeaderActions: 'true' }}>
            {actions}
            {hasTabMenu && !!tab && <TabMenuButton />}
          </HStack>
        )}
        {surface?.kind === 'panel' && (
          <>
            {surface.isPassing && <KeepButton text={text} />}
            <CloseButton label={t('Fermer')} onPress={surface.close} />
          </>
        )}
        {surface?.kind === 'page' && canClose && (
          <CloseButton label={t('Fermer')} onPress={onBack ?? goBack} />
        )}
        {surface?.kind === 'tab' && (
          <>
            <AddBesideButton tabId={surface.tabId} />
            <PutAwayButton tabId={surface.tabId} />
            {isEnlarged ? (
              <ShowOthersButton count={hiddenCount} />
            ) : (
              <LeaveTableButton tabId={surface.tabId} />
            )}
          </>
        )}
      </HStack>
    </WindowHeaderContext.Provider>
  )
}

const TITLE_LINE = 26

const HeaderTitle = ({
  title,
  titleStyle,
  subTitle,
  onTitlePress,
}: Pick<WindowHeaderProps, 'title' | 'titleStyle' | 'subTitle' | 'onTitlePress'>): ReactNode => (
  // On one line: what is said beside the title leaves first, whole, for want of room.
  <HStack
    className="flex-1 min-w-0 flex-wrap overflow-hidden"
    style={{ height: TITLE_LINE, alignContent: 'flex-start' }}
  >
    <Text
      className="font-bold text-[14px]"
      accessibilityRole={onTitlePress ? 'button' : 'header'}
      numberOfLines={1}
      onPress={onTitlePress}
      style={[{ flexShrink: 1, maxWidth: '100%' }, titleStyle, { lineHeight: TITLE_LINE }]}
    >
      {title}
    </Text>
    {!!subTitle && (
      <Text
        className="text-[12.5px] text-grey ml-[8px] min-w-0"
        numberOfLines={1}
        style={{ flexGrow: 1, flexShrink: 1, flexBasis: 60, lineHeight: TITLE_LINE }}
      >
        {subTitle}
      </Text>
    )}
  </HStack>
)

/** A whole page header: the row, its line, and what the page sets under it. */
export default function WindowHeader({
  title,
  titleStyle,
  subTitle,
  onTitlePress,
  background,
  children,
  ...row
}: WindowHeaderProps) {
  const inset = useWorkspaceHeaderInset()
  const surface = useHeaderSurface()
  const isPassing = surface?.kind === 'panel' && surface.isPassing
  return (
    <Box
      testID="workspace-page-header"
      dataSet={windowDragRegion(inset)}
      className={twMerge('overflow-hidden border-separator', background ? 'bg-reverse' : '')}
      style={{ borderBottomWidth: StyleSheet.hairlineWidth }}
    >
      <WindowHeaderRow {...row}>
        <HeaderTitle
          title={title}
          // In italics, what goes away unless it is kept.
          titleStyle={isPassing ? { fontStyle: 'italic', ...titleStyle } : titleStyle}
          subTitle={subTitle}
          onTitlePress={onTitlePress}
        />
      </WindowHeaderRow>
      {children}
    </Box>
  )
}
