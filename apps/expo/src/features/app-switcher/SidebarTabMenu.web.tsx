import { useAtomValue } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { MenuView } from '~common/ui/MenuView'
import { sideBySideTabsAtom } from '~state/tabs'
import type { SidebarTabMenuProps } from './SidebarTabMenu'
import { useTabLayoutActions } from './useTabLayoutActions'
import { useTabRowActions } from './useTabRowActions.web'

/** The « … » of a row in the sidebar: what lays its Tab beside others, or acts on all its Tabs. */
export default function SidebarTabMenu(props: SidebarTabMenuProps) {
  if (!useAtomValue(sideBySideTabsAtom)) return null
  return props.rowTabIds ? <RowMenu {...props} /> : <TabMenu {...props} />
}

type MenuProps = Omit<SidebarTabMenuProps, 'tabId'> &
  Pick<ReturnType<typeof useTabLayoutActions>, 'actions' | 'run'>

function TabMenu(props: SidebarTabMenuProps) {
  return <Menu {...props} {...useTabLayoutActions(props.tabId)} />
}

function RowMenu(props: SidebarTabMenuProps) {
  return <Menu {...props} {...useTabRowActions(props.rowTabIds!)} />
}

function Menu({ title, shown, onOpened, children, actions, run }: MenuProps) {
  const { t } = useTranslation()
  if (!actions.length) return null
  return (
    <MenuView
      actions={actions}
      style={{ opacity: shown ? 1 : 0 }}
      accessibilityLabel={t('tabs.actionsOf', { title })}
      onPressAction={({ nativeEvent }) => {
        const isClosing = /close|separate/.test(nativeEvent.event)
        if (run(nativeEvent.event) && !isClosing) onOpened?.()
      }}
    >
      {children}
    </MenuView>
  )
}
