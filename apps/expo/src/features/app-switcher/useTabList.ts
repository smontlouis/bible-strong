import { useAtomValue, useSetAtom } from 'jotai/react'
import { atom } from 'jotai/vanilla'
import { useState } from 'react'
import { getTabList, getTabListTitle } from '~state/tabLists'
import { showTabListAtom, tabsAtom } from '~state/tabs'
import { useHeaderSurface } from './headerSurface'

/** In a Tab that shows an entry of a list (a word, a study…), that list and the way back to it. */
export const useTabList = () => {
  const surface = useHeaderSurface()
  const tabId = surface?.kind === 'tab' && !surface.list ? surface.tabId : undefined
  const [listAtom] = useState(() =>
    atom(get => {
      const tab = tabId && get(tabsAtom).find(({ id }) => id === tabId)
      return tab ? getTabList(tab) : undefined
    })
  )
  const list = useAtomValue(listAtom)
  const showList = useSetAtom(showTabListAtom)
  return tabId && list ? { title: getTabListTitle(list), show: () => showList(tabId) } : undefined
}
