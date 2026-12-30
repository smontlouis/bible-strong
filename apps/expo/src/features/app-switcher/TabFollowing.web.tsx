import { useEffect, useEffectEvent, useRef } from 'react'
import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import { getPageScroller } from '~features/bible/BibleDOM/biblePage'
import { scrollDOMTo } from '~features/bible/BibleDOM/domScroll'
import { isEditingTarget } from '~features/keyboard-shortcuts/keyboardTargets'
import { matchShortcut } from '~features/keyboard-shortcuts/keymap'
import {
  convertPlace,
  findSelectingText,
  followChanges,
  followPlace,
  getLinkedSelection,
  isLinkedBible,
} from '~state/tabFollowing'
import {
  activeGroupAtom,
  activeTabIdAtom,
  activeTabTableAtom,
  deselectReadVersesAtom,
  leadPlaceAtom,
  leadTabIdAtom,
  updateActiveGroupAtom,
  visibleTabIdsAtom,
} from '~state/tabs'
import { getLinkedScroll, type SharedPlace } from './linkedScroll'
import { measurePageText } from './linkedText.web'
import SelectedVersesMark from './SelectedVersesMark.web'
import { findTabOfElement, findTabPage } from './tabPages.web'

/** A text goes on gliding a little after the last move of the wheel. */
const WHEEL_HOLD_MS = 600
const MAX_ALIGNMENTS = 6

/**
 * Makes the Tabs beside a Bible text follow it (tabFollowing.ts). The Bible Tabs of the web share
 * one document: the same chapter in two versions scrolls together without going through React.
 */
export default function TabFollowing() {
  const store = useStore()
  const group = useAtomValue(activeGroupAtom)
  const table = useAtomValue(activeTabTableAtom)
  const leadTabId = useAtomValue(leadTabIdAtom)
  const place = useAtomValue(leadPlaceAtom)
  const visibleTabIds = useAtomValue(visibleTabIdsAtom)
  const updateGroup = useSetAtom(updateActiveGroupAtom)
  const wheeledRef = useRef<{ tabId: string; at: number } | null>(null)

  const findBibleVersion = (tabId: string) => {
    const tab = store.get(activeGroupAtom).tabs.find(candidate => candidate.id === tabId)
    return tab?.type === 'bible' ? tab.data.selectedVersion : undefined
  }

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
  const formerPlaceRef = useRef({ tableId, place })
  useEffect(() => {
    const former = formerPlaceRef.current
    formerPlaceRef.current = { tableId, place }
    // Back on Tabs side by side, or just laid there: they show what they showed.
    if (!tableId || !place || !former.place || former.tableId !== tableId) return
    const { place: formerPlace } = former
    updateGroup(current => followPlace(current, tableId, place, formerPlace))
  }, [tableId, place, updateGroup])

  const linkedTabIds = leadTabId
    ? visibleTabIds.filter(tabId => isLinkedBible(group, tabId, leadTabId))
    : []

  /** The text that takes the others along: the one under the wheel, clicked or not; else the lead. */
  const getScrolledTabId = useEffectEvent(() => {
    const wheeled = wheeledRef.current
    return wheeled &&
      performance.now() - wheeled.at < WHEEL_HOLD_MS &&
      linkedTabIds.includes(wheeled.tabId)
      ? wheeled.tabId
      : leadTabId
  })

  const alignLinkedBibles = useEffectEvent((sourceTabId = leadTabId) => {
    if (!sourceTabId || !leadTabId || !place || !linkedTabIds.length) return
    const source = findTabPage(sourceTabId)
    const version = findBibleVersion(sourceTabId)
    const text = source && measurePageText(source)
    if (!text || !version) return
    let hasMoved = false
    for (const tabId of [leadTabId, ...linkedTabIds]) {
      if (tabId === sourceTabId) continue
      const page = findTabPage(tabId)
      const linkedVersion = findBibleVersion(tabId)
      const linkedText = page && measurePageText(page)
      if (!linkedText || !linkedVersion) continue
      const places: SharedPlace[] = [[text.start, linkedText.start]]
      for (const [verse, top] of text.verses) {
        const linkedPlace = convertPlace({ ...place, verse, version }, linkedVersion)
        const linkedTop = linkedText.verses.get(linkedPlace.verse)
        if (linkedPlace.chapter === place.chapter && linkedTop !== undefined) {
          places.push([top, linkedTop])
        }
      }
      places.push([text.end, linkedText.end])
      const top = getLinkedScroll(text.scrollTop, places, [text, linkedText])
      if (top !== null && Math.abs(top - linkedText.scrollTop) >= 1) {
        scrollDOMTo(linkedText.scroller, { top })
        hasMoved = true
      }
    }
    return hasMoved
  })

  useEffect(() => {
    let frame = 0
    const onScroll = (event: Event) => {
      const tabId = getScrolledTabId()
      const page = tabId && findTabPage(tabId)
      if (!page || event.target !== getPageScroller(page)) return
      cancelAnimationFrame(frame)
      // Verses take their real height once they are near the screen: a text brought far away is
      // brought there again as long as that moves it.
      const align = (attempts: number) => {
        frame = requestAnimationFrame(() => {
          if (alignLinkedBibles(tabId) && attempts > 1) align(attempts - 1)
        })
      }
      align(MAX_ALIGNMENTS)
    }
    const onWheel = (event: WheelEvent) => {
      const tabId = event.target instanceof Element ? findTabOfElement(event.target) : undefined
      wheeledRef.current = tabId ? { tabId, at: performance.now() } : null
    }
    // Pressing a text makes it lead, and the keys scroll that one.
    const forgetWheel = () => {
      wheeledRef.current = null
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    document.addEventListener('wheel', onWheel, { capture: true, passive: true })
    document.addEventListener('pointerdown', forgetWheel, true)
    document.addEventListener('keydown', forgetWheel, true)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('scroll', onScroll, true)
      document.removeEventListener('wheel', onWheel, true)
      document.removeEventListener('pointerdown', forgetWheel, true)
      document.removeEventListener('keydown', forgetWheel, true)
    }
  }, [])

  // The menu of the selection answers Escape in its own text; beside it, nothing would.
  const deselect = useSetAtom(deselectReadVersesAtom)
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || isEditingTarget(event.target)) return
    const selectingTab = leadTabId && findSelectingText(group, leadTabId)
    if (!selectingTab || store.get(activeTabIdAtom) === selectingTab.id) return
    if (!matchShortcut(event, 'deselect') || document.querySelector('[role="dialog"]')) return
    event.preventDefault()
    deselect()
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  // Just linked, or just laid: level with the lead once its own text is on screen.
  const linkedKey = linkedTabIds.join()
  useEffect(() => {
    if (!linkedKey) return
    const timers = [100, 700].map(delay => setTimeout(() => alignLinkedBibles(), delay))
    return () => timers.forEach(clearTimeout)
  }, [linkedKey, leadTabId, place?.chapter, place?.book])

  if (!leadTabId) return null
  return getLinkedSelection(group, leadTabId)
    .filter(({ tabId }) => visibleTabIds.includes(tabId))
    .map(({ tabId, start, end }) => (
      <SelectedVersesMark key={`${tabId}-${start}`} tabId={tabId} start={start} end={end} />
    ))
}
