import { useAtomValue } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { MenuView } from '~common/ui/MenuView'
import { sideBySideTabsAtom } from '~state/tabs'
import type { SidebarTabMenuProps } from './SidebarTabMenu'
import { useTabLayoutActions } from './useTabLayoutActions'

/** The « … » of a Tab in the sidebar: what its header offers to lay it beside others. */
export default function SidebarTabMenu(props: SidebarTabMenuProps) {
  return useAtomValue(sideBySideTabsAtom) ? <TabMenu {...props} /> : null
}

function TabMenu({ tabId, title, shown, onOpened, children }: SidebarTabMenuProps) {
  const { t } = useTranslation()
  const { actions, run } = useTabLayoutActions(tabId)
  if (!actions.length) return null
  return (
    <MenuView
      actions={actions}
      style={{ opacity: shown ? 1 : 0 }}
      accessibilityLabel={t('tabs.actionsOf', { title })}
      onPressAction={({ nativeEvent }) => {
        const isClosing = nativeEvent.event.endsWith('close')
        if (run(nativeEvent.event) && !isClosing) onOpened?.()
      }}
    >
      {children}
    </MenuView>
  )
}
