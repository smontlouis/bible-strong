import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import type { MenuAction } from '~common/ui/MenuView'
import { findTabTable, getTableTabIds, MIN_TAB_COLUMN_ROOM } from '~state/tabTables'
import {
  activeTabIdAtom,
  activeTabTableAtom,
  enlargedTabIdAtom,
  leaveTabTableAtom,
  placeTabBesideAtom,
  readerWidthAtom,
  selectTabAtom,
  sideBySideTabsAtom,
  tabGroupsAtom,
  visibleTabIdsAtom,
} from '~state/tabs'
import { useHeaderSurface } from './headerSurface'
import { usePhoneTabActions } from './usePhoneTabActions'
import { useCloseWorkspaceTab } from './utils/useCloseWorkspaceTab'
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
  const leaveTable = useSetAtom(leaveTabTableAtom)
  const select = useSetAtom(selectTabAtom)
  const enlarge = useSetAtom(enlargedTabIdAtom)
  const closeTab = useCloseWorkspaceTab()
  const isWide = useResponsiveWorkspace()
  const phoneActions = usePhoneTabActions()

  if (!isWide) return phoneActions

  const tabId = ownTabId ?? (surface?.kind === 'tab' ? surface.tabId : undefined)
  const group = groups.find(candidate => candidate.tabs.some(tab => tab.id === tabId))
  const tab = group?.tabs.find(candidate => candidate.id === tabId)
  if (!isOn || !group || !tab || !tabId) return { actions: [], run: () => false }

  // Not measured yet, the reader is behind another page.
  const hasRoom = !readerWidth || readerWidth >= 2 * MIN_TAB_COLUMN_ROOM
  const isVisible = visibleTabIds.includes(tabId)
  const isEnlarged = enlargedTabId === tabId && isVisible
  const cols = activeTable?.cols ?? []
  const at = cols.findIndex(column => column.tabs.includes(tabId))
  const isAlone = cols[at]?.tabs.length === 1
  const neighbour = cols[at - 1] ?? cols[at + 1]

  const actions: MenuAction[] = [
    ...(!isVisible && hasRoom && at < 0 && visibleTabIds[0]
      ? [
          {
            id: `${PREFIX}beside`,
            title: t('tabs.openBeside'),
            image: 'rectangle.split.2x1' as const,
          },
        ]
      : []),
    ...(at >= 0 && !isEnlarged && !(at === 0 && isAlone)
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
    ...(at >= 0 && (isEnlarged || visibleTabIds.length > 1)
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
      case 'beside': {
        const besideTabId = activeTable
          ? getTableTabIds(activeTable).at(-1)!
          : store.get(activeTabIdAtom)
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
