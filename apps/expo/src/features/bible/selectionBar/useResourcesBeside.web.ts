import { useAtomValue } from 'jotai/react'
import { getTabChain } from '~state/tabFollowing'
import { activeGroupAtom, activeTabIdAtom, visibleTabIdsAtom, type TabItem } from '~state/tabs'
import type { StudyAction } from '../SelectedVersesModal/components/StudyTab'

const RESOURCE_OF_TAB: Partial<Record<TabItem['type'], StudyAction['id']>> = {
  commentary: 'commentary',
  compare: 'compare',
}

/** The resources that already follow the selection beside the reader, and the Tab of each. */
export default function useResourcesBeside(): Map<StudyAction['id'], string> {
  const group = useAtomValue(activeGroupAtom)
  const activeTabId = useAtomValue(activeTabIdAtom)
  const visibleTabIds = useAtomValue(visibleTabIdsAtom)
  const beside = new Map<StudyAction['id'], string>()
  for (const { id, type } of group.tabs) {
    const resource = RESOURCE_OF_TAB[type]
    if (!resource || id === activeTabId || !visibleTabIds.includes(id)) continue
    if (getTabChain(group, id) === 'on') beside.set(resource, id)
  }
  return beside
}
