import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { MenuView, type MenuAction } from '~common/ui/MenuView'
import { findTabTable, getTableTabIds, MIN_TAB_COLUMN_ROOM } from '~state/tabTables'
import {
  activeTabIdAtom,
  activeTabTableAtom,
  placeTabBesideAtom,
  readerWidthAtom,
  separateTabAtom,
  sideBySideTabsAtom,
  tabGroupsAtom,
  visibleTabIdsAtom,
} from '~state/tabs'
import type { SidebarTabMenuProps } from './SidebarTabMenu'

/** The « … » of a Tab in the sidebar: opens it beside the one on screen, or parts them. */
export default function SidebarTabMenu(props: SidebarTabMenuProps) {
  return useAtomValue(sideBySideTabsAtom) ? <TabMenu {...props} /> : null
}

function TabMenu({ tabId, title, shown, onOpened, children }: SidebarTabMenuProps) {
  const { t } = useTranslation()
  const store = useStore()
  const visibleTabIds = useAtomValue(visibleTabIdsAtom)
  const readerWidth = useAtomValue(readerWidthAtom)
  const isInTable = useAtomValue(tabGroupsAtom).some(group => findTabTable(group, tabId))
  const placeBeside = useSetAtom(placeTabBesideAtom)
  const separate = useSetAtom(separateTabAtom)
  // Not measured yet, the reader is behind another page.
  const hasRoom = !readerWidth || readerWidth >= 2 * MIN_TAB_COLUMN_ROOM
  const canOpenBeside = hasRoom && !visibleTabIds.includes(tabId) && !!visibleTabIds[0]

  const actions: MenuAction[] = [
    ...(canOpenBeside
      ? [{ id: 'beside', title: t('tabs.openBeside'), image: 'rectangle.split.2x1' as const }]
      : []),
    ...(isInTable ? [{ id: 'separate', title: t('tabs.separate'), image: 'xmark' as const }] : []),
  ]
  if (!actions.length) return null
  return (
    <MenuView
      actions={actions}
      style={{ opacity: shown ? 1 : 0 }}
      accessibilityLabel={t('tabs.actionsOf', { title })}
      onPressAction={({ nativeEvent }) => {
        if (nativeEvent.event === 'separate') return separate(tabId)
        const table = store.get(activeTabTableAtom)
        const besideTabId = table ? getTableTabIds(table).at(-1)! : store.get(activeTabIdAtom)
        if (placeBeside({ tabId, besideTabId, side: 'right' })) onOpened?.()
      }}
    >
      {children}
    </MenuView>
  )
}
