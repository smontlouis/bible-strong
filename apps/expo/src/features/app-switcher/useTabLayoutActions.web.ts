import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import type { MenuAction } from '~common/ui/MenuView'
import {
  findTabTable,
  getLaidColumns,
  getSmallTabIds,
  getTabFloats,
  getTableTabIds,
  hasFloatRoom,
  MAX_TAB_COLUMNS,
} from '~state/tabTables'
import {
  activeTabIdAtom,
  activeTabTableAtom,
  addNewTabBesideAtom,
  enlargedTabIdAtom,
  floatTabAtom,
  placeTabBesideAtom,
  putTabAwayAtom,
  putTabBackAtom,
  readerWidthAtom,
  selectTabAtom,
  sideBySideTabsAtom,
  tabGroupsAtom,
  visibleTabIdsAtom,
} from '~state/tabs'
import { useHeaderSurface } from './headerSurface'
import { usePhoneTabActions } from './usePhoneTabActions'
import { useCloseWorkspaceTab } from './utils/useCloseWorkspaceTab'
import { useLeaveTable } from './utils/useLeaveTable'
import { useResponsiveWorkspace } from './utils/useResponsiveWorkspace'

const PREFIX = 'tab-layout-'

/**
 * What the « … » of a Tab offers to lay it beside others, in its header and in the sidebar.
 * Without `tabId`, the Tab whose header holds the menu.
 */
export const useTabLayoutActions = (ownTabId?: string) => {
  const { t } = useTranslation()
  const store = useStore()
  const surface = useHeaderSurface()
  const isOn = useAtomValue(sideBySideTabsAtom)
  const visibleTabIds = useAtomValue(visibleTabIdsAtom)
  const activeTable = useAtomValue(activeTabTableAtom)
  const enlargedTabId = useAtomValue(enlargedTabIdAtom)
  const readerWidth = useAtomValue(readerWidthAtom)
  const groups = useAtomValue(tabGroupsAtom)
  const placeBeside = useSetAtom(placeTabBesideAtom)
  const leaveTable = useLeaveTable()
  const select = useSetAtom(selectTabAtom)
  const float = useSetAtom(floatTabAtom)
  const putBack = useSetAtom(putTabBackAtom)
  const putAway = useSetAtom(putTabAwayAtom)
  const enlarge = useSetAtom(enlargedTabIdAtom)
  const addBeside = useSetAtom(addNewTabBesideAtom)
  const closeTab = useCloseWorkspaceTab()
  const isWide = useResponsiveWorkspace()
  const phoneActions = usePhoneTabActions()

  if (!isWide) return phoneActions

  const tabId = ownTabId ?? (surface?.kind === 'tab' ? surface.tabId : undefined)
  const group = groups.find(candidate => candidate.tabs.some(tab => tab.id === tabId))
  const tab = group?.tabs.find(candidate => candidate.id === tabId)
  if (!isOn || !group || !tab || !tabId) return { actions: [], run: () => false }

  // Not measured yet, the reader is behind another page.
  const hasRoom = !readerWidth || hasFloatRoom(readerWidth)
  const isVisible = visibleTabIds.includes(tabId)
  const isEnlarged = enlargedTabId === tabId && isVisible
  const cols = activeTable ? getLaidColumns(activeTable) : []
  const isInTable = !!activeTable && getTableTabIds(activeTable).includes(tabId)
  const isFloating =
    isInTable && getTabFloats(activeTable).some(candidate => candidate.tabId === tabId)
  const isSmall = isInTable && getSmallTabIds(activeTable).includes(tabId)
  // One Tab at least stays under the windows.
  const canBeLifted = cols.flatMap(column => column.tabs).length > 1
  const at = cols.findIndex(column => column.tabs.includes(tabId))
  const isAlone = cols[at]?.tabs.length === 1
  const neighbour = cols[at - 1] ?? cols[at + 1]

  const actions: MenuAction[] = [
    ...(hasRoom && isVisible && !isEnlarged
      ? [{ id: `${PREFIX}new`, title: t('tabs.newBeside'), image: 'plus' as const }]
      : []),
    ...(!isVisible && hasRoom && !isInTable && visibleTabIds[0]
      ? [
          {
            id: `${PREFIX}beside`,
            title: t('tabs.openBeside'),
            image: 'rectangle.split.2x1' as const,
          },
        ]
      : []),
    // Every column taken, a Tab that shares one has no place of its own at the left.
    ...(at >= 0 && !isEnlarged && (isAlone ? at > 0 : cols.length < MAX_TAB_COLUMNS)
      ? [{ id: `${PREFIX}left`, title: t('tabs.placeLeft'), image: 'sidebar.left' as const }]
      : []),
    ...(at >= 0 && !isEnlarged && isAlone && neighbour
      ? [
          {
            id: `${PREFIX}below`,
            title: t('tabs.placeBelow'),
            image: 'rectangle.split.1x2' as const,
          },
        ]
      : []),
    ...(readerWidth > 0 &&
    hasRoom &&
    !isEnlarged &&
    (isInTable ? at >= 0 && canBeLifted : !isVisible && visibleTabIds[0])
      ? [{ id: `${PREFIX}float`, title: t('tabs.float'), image: 'square.stack.3d.up' as const }]
      : []),
    ...(hasRoom && !isEnlarged && (isFloating || isSmall)
      ? [{ id: `${PREFIX}back`, title: t('tabs.putBack'), image: 'rectangle.split.2x1' as const }]
      : []),
    ...(hasRoom && !isEnlarged && isVisible && (isFloating || (at >= 0 && canBeLifted))
      ? [{ id: `${PREFIX}away`, title: t('tabs.putAway'), image: 'minus' as const }]
      : []),
    ...(isInTable && (isEnlarged || visibleTabIds.length > 1)
      ? [
          {
            id: `${PREFIX}enlarge`,
            title: t(isEnlarged ? 'tabs.showBeside' : 'tabs.enlarge'),
            image: isEnlarged
              ? ('arrow.down.right.and.arrow.up.left' as const)
              : ('arrow.up.left.and.arrow.down.right' as const),
          },
        ]
      : []),
    ...(findTabTable(group, tabId)
      ? [{ id: `${PREFIX}separate`, title: t('tabs.separate'), image: 'minus.square' as const }]
      : []),
    ...(tab.isRemovable
      ? [{ id: `${PREFIX}close`, title: t('tabs.close'), image: 'xmark' as const }]
      : []),
  ]

  const run = (id: string | undefined) => {
    if (!id?.startsWith(PREFIX)) return false
    switch (id.slice(PREFIX.length)) {
      case 'new':
        // A Tab that floats is no place to go beside.
        addBeside(at >= 0 ? tabId : undefined)
        break
      case 'beside': {
        const besideTabId = activeTable ? cols.at(-1)!.tabs.at(-1)! : store.get(activeTabIdAtom)
        placeBeside({ tabId, besideTabId, side: 'right' })
        break
      }
      case 'left': {
        const besideTabId = cols[0].tabs.find(candidate => candidate !== tabId)
        if (besideTabId) placeBeside({ tabId, besideTabId, side: 'left' })
        break
      }
      case 'below':
        placeBeside({ tabId, besideTabId: neighbour.tabs.at(-1)!, side: 'below' })
        break
      case 'float':
        float(tabId)
        break
      case 'back':
        putBack(tabId)
        break
      case 'away':
        putAway(tabId)
        break
      case 'enlarge':
        if (!isEnlarged) select(tabId)
        enlarge(isEnlarged ? null : tabId)
        break
      case 'separate':
        leaveTable(tabId)
        break
      case 'close':
        closeTab(group, tabId)
    }
    return true
  }
  return { actions, run }
}
