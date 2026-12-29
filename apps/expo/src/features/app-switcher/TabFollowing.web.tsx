import { useEffect, useEffectEvent, useRef } from 'react'
import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import {
  findPageVerse,
  findPageVerses,
  getPageReadingLine,
  getPageScroller,
} from '~features/bible/BibleDOM/biblePage'
import { getDOMScrollTop, scrollDOMTo } from '~features/bible/BibleDOM/domScroll'
import { findReadingAnchor, getReadingAnchorOffset } from '~features/bible/BibleDOM/readingAnchor'
import { isEditingTarget } from '~features/keyboard-shortcuts/keyboardTargets'
import { matchShortcut } from '~features/keyboard-shortcuts/keymap'
import { convertPlace, followChanges, followPlace, isLinkedBible } from '~state/tabFollowing'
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
import { findTabOfElement, findTabPage } from './tabPages.web'

/** A text goes on gliding a little after the last move of the wheel. */
const WHEEL_HOLD_MS = 600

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
    const sourceVersion = findBibleVersion(sourceTabId)
    if (!source || !sourceVersion) return
    const line = getPageReadingLine(source)
    const isAtTop = getDOMScrollTop(getPageScroller(source)) <= 0
    const anchor = findReadingAnchor(findPageVerses(source), line)
    if (!anchor) return
    // Between two verses, or above the first one: the space left above the verse is kept too.
    const anchorTop = findPageVerse(source, `verset-${anchor.verse}`)?.getBoundingClientRect().top
    const spaceAbove = Math.max(0, (anchorTop ?? line) - line)
    for (const tabId of [leadTabId, ...linkedTabIds]) {
      if (tabId === sourceTabId) continue
      const page = findTabPage(tabId)
      const version = findBibleVersion(tabId)
      if (!page || !version) continue
      const target = getPageScroller(page)
      if (isAtTop) {
        scrollDOMTo(target, { top: 0 })
        continue
      }
      const { chapter, verse } = convertPlace(
        { ...place, verse: anchor.verse, version: sourceVersion },
        version
      )
      if (chapter !== place.chapter) continue
      const offset = getReadingAnchorOffset(
        findPageVerses(page),
        { ...anchor, verse },
        getPageReadingLine(page) + spaceAbove
      )
      if (offset !== null && Math.abs(offset) >= 1) {
        scrollDOMTo(target, { top: getDOMScrollTop(target) + offset })
      }
    }
  })

  useEffect(() => {
    let frame = 0
    const onScroll = (event: Event) => {
      const tabId = getScrolledTabId()
      const page = tabId && findTabPage(tabId)
      if (!page || event.target !== getPageScroller(page)) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => alignLinkedBibles(tabId))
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
    if (!place?.selection || store.get(activeTabIdAtom) === leadTabId) return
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

  return null
}
