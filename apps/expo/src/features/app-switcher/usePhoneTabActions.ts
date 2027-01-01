import { useAtomValue, useSetAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import type { MenuAction } from '~common/ui/MenuView'
import { getTabChain } from '~state/tabFollowing'
import { findTabTable } from '~state/tabTables'
import { separateTabAtom, sideBySideTabsAtom, tabGroupsAtom, toggleTabChainAtom } from '~state/tabs'
import { useHeaderSurface } from './headerSurface'

const PREFIX = 'tab-set-'

/**
 * What the « … » of a Tab offers where Tabs are read one at a time: whether it follows the text it
 * is kept with, and to part from it.
 */
export const usePhoneTabActions = () => {
  const { t } = useTranslation()
  const surface = useHeaderSurface()
  const isOn = useAtomValue(sideBySideTabsAtom)
  const groups = useAtomValue(tabGroupsAtom)
  const toggleChain = useSetAtom(toggleTabChainAtom)
  const separate = useSetAtom(separateTabAtom)

  const tabId = surface?.kind === 'tab' ? surface.tabId : undefined
  const group = groups.find(candidate => candidate.tabs.some(tab => tab.id === tabId))
  if (!isOn || !group || !tabId || !findTabTable(group, tabId)) {
    return { actions: [], run: () => false }
  }
  const chain = getTabChain(group, tabId)
  const actions: MenuAction[] = [
    ...(chain
      ? [{ id: `${PREFIX}follow`, title: t('tabs.follow'), image: 'link' as const, state: chain }]
      : []),
    { id: `${PREFIX}separate`, title: t('tabs.separate'), image: 'minus.square' as const },
  ]
  const run = (id: string | undefined) => {
    if (!id?.startsWith(PREFIX)) return false
    if (id === `${PREFIX}follow`) toggleChain(tabId)
    else separate(tabId)
    return true
  }
  return { actions, run }
}
