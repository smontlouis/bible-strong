import { useState } from 'react'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { atom } from 'jotai/vanilla'
import { selectAtom } from 'jotai/vanilla/utils'
import { shallowEqual } from 'react-redux'
import verseToReference from '~helpers/verseToReference'
import { getTabChain } from '~state/tabFollowing'
import {
  activeGroupAtom,
  deselectReadVersesAtom,
  leadPlaceAtom,
  sideBySideTabsAtom,
  toggleTabChainAtom,
  type TabItem,
} from '~state/tabs'
import { useHeaderSurface } from './headerSurface'

/**
 * In a list of the reader's own notes or studies kept with a Bible text, the passage it keeps to:
 * the verses selected in the text, else its chapter. Undefined where no text is there to follow.
 * `isFollowed` false: its chain is cut, and it shows everything.
 */
export const useReadPassage = () => {
  const surface = useHeaderSurface()
  const tabId = surface?.kind === 'tab' ? surface.tabId : undefined
  // Covered by the entry chosen in it, the list stays as it was left.
  const isCovered = surface?.kind === 'tab' && surface.list === 'covered'
  const [passageAtom] = useState(() =>
    selectAtom(
      atom(get => {
        if (!tabId || !get(sideBySideTabsAtom)) return undefined
        const group = get(activeGroupAtom)
        const tab = group.tabs.find(({ id }) => id === tabId)
        const list = tab && ({ ...tab, data: {} } as TabItem)
        const chain = getTabChain(group, tabId, list)
        const place = chain && get(leadPlaceAtom)
        if (!place) return undefined
        const { book, chapter, version, selection } = place
        return { book, chapter, version, selection, isFollowed: chain === 'on' }
      }),
      // Not the verse reached by scrolling: it changes nothing here.
      passage => passage,
      shallowEqual
    )
  )
  const read = useAtomValue(passageAtom)
  const [passage, setPassage] = useState(read)
  if (!isCovered && passage !== read) setPassage(read)
  const deselect = useSetAtom(deselectReadVersesAtom)
  const toggleChain = useSetAtom(toggleTabChainAtom)
  if (!passage || !tabId) return undefined

  const selected = Object.keys(passage.selection ?? {})
  return {
    ...passage,
    label: selected.length
      ? verseToReference(selected)
      : verseToReference({ bookNum: passage.book, chapterNum: passage.chapter }),
    isSelection: selected.length > 0,
    /** Cuts the chain, or lets the list follow again. */
    toggle: () => toggleChain(tabId),
    /** From the verses selected to their chapter, from the chapter to everything. */
    leave: selected.length ? () => deselect() : () => toggleChain(tabId),
  }
}
