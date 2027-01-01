import { useSyncExternalStore } from 'react'
import { useAtomValue } from 'jotai/react'
import { findTabOfElement } from '~features/app-switcher/tabPages.web'
import { visibleTabIdsAtom } from '~state/tabs'
import { getStudyEditors, subscribeToStudyEditors } from '../StudiesDOM/studyEditors'

/** The Study on screen, beside the reader or in the side panel; of two, the last written in. */
export const useStudyOnScreen = (): (() => string | undefined) | undefined => {
  const editors = useSyncExternalStore(subscribeToStudyEditors, getStudyEditors, getStudyEditors)
  const visibleTabIds = useAtomValue(visibleTabIdsAtom)
  const onScreen = editors.filter(({ element }) => {
    const tabId = findTabOfElement(element)
    return !tabId || visibleTabIds.includes(tabId)
  })
  if (!onScreen.length) return undefined
  return () => [...onScreen].sort((a, b) => b.usedAt - a.usedAt)[0]?.studyId
}
