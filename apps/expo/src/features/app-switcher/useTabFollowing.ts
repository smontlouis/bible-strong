import { useEffect, useRef } from 'react'
import { useAtomValue, useSetAtom } from 'jotai/react'
import { bringLinkedTexts, followChanges, followPlace } from '~state/tabFollowing'
import {
  activeGroupAtom,
  activeTabTableAtom,
  followInActiveGroupAtom,
  leadPlaceAtom,
  leadTabIdAtom,
} from '~state/tabs'

/**
 * Makes the Tabs kept with a Bible text follow it (tabFollowing.ts), on screen beside it or not.
 * `isAlone`: they are read one at a time.
 */
export const useTabFollowing = (isAlone = false) => {
  const group = useAtomValue(activeGroupAtom)
  const table = useAtomValue(activeTabTableAtom)
  const leadTabId = useAtomValue(leadTabIdAtom)
  const place = useAtomValue(leadPlaceAtom)
  const updateGroup = useSetAtom(followInActiveGroupAtom)

  // Bibles linked to the lead change chapter with it, a copy displayed otherwise is linked…
  const formerRef = useRef(group)
  useEffect(() => {
    const former = formerRef.current
    formerRef.current = group
    if (former !== group && table) {
      updateGroup(current => followChanges(former, current, table.id, leadTabId))
    }
  }, [group, table, leadTabId, updateGroup])

  // The commentaries and comparisons beside it go with the lead: its chapter, the verses selected.
  const tableId = table?.id
  const formerPlaceRef = useRef({ tableId, leadTabId, place })
  useEffect(() => {
    const former = formerPlaceRef.current
    formerPlaceRef.current = { tableId, leadTabId, place }
    // Back on Tabs side by side, or just laid there: they show what they showed.
    if (!tableId || !leadTabId || !place || !former.place || former.tableId !== tableId) return
    const { place: formerPlace } = former
    updateGroup(current => followPlace(current, tableId, place, formerPlace, isAlone))
    // On screen, the linked texts scroll with the lead instead (TabFollowing.web.tsx).
    if (!isAlone || former.leadTabId !== leadTabId) return
    const [selected] = Object.keys(place.selection ?? {}).map(key => Number(key.split('-')[2]))
    const verse =
      selected && place.selection !== formerPlace.selection
        ? selected
        : place.verse !== formerPlace.verse
          ? place.verse
          : undefined
    if (verse) updateGroup(current => bringLinkedTexts(current, leadTabId, verse))
  }, [tableId, leadTabId, place, isAlone, updateGroup])
}
