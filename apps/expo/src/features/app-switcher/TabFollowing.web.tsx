import { useEffect, useEffectEvent, useRef } from 'react'
import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import { getPageScroller } from '~features/bible/BibleDOM/biblePage'
import { getDOMScrollTop, scrollDOMTo } from '~features/bible/BibleDOM/domScroll'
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
import {
  getGapShare,
  getLinkedScroll,
  getPressedVerseScroll,
  type SharedPlace,
} from './linkedScroll'
import { getVersePlace, measurePageText, type PageText } from './linkedText.web'
import SelectedVersesMark from './SelectedVersesMark.web'
import { findTabOfElement, findTabPage } from './tabPages.web'

/** A text goes on gliding a little after the last move of the wheel. */
const WHEEL_HOLD_MS = 600
const MAX_ALIGNMENTS = 10
/** A text brought far away takes its height a few frames later: one still frame proves nothing. */
const STILL_FRAMES = 3
/** How long the linked texts take to go to a verse pressed. */
const GLIDE_MS = 320

const easeOut = (progress: number) => 1 - (1 - progress) ** 3

/**
 * The gaps a pressed verse leaves between the texts and their common line, by Tab: closed little
 * by little as the text they are measured from scrolls on (`getGapShare`).
 */
type Gaps = {
  tabId: string
  scrollTop: number
  byTab: Map<string, number>
  /** How far each text was scrolled when last placed: a wheel is heard of once it has scrolled. */
  scrollTops: Map<string, number>
}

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
  const gapsRef = useRef<Gaps | null>(null)
  const glideRef = useRef(0)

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

  /** The text scrolled and those linked to it, each with where the common line brings it. */
  const measureLinkedBibles = (sourceTabId: string | undefined) => {
    if (!sourceTabId || !leadTabId || !place || !linkedTabIds.length) return null
    const tabIds = [leadTabId, ...linkedTabIds]
    const source = tabIds.includes(sourceTabId) && findTabPage(sourceTabId)
    const version = findBibleVersion(sourceTabId)
    const text = source && measurePageText(source)
    if (!text || !version) return null
    const linkedTexts = tabIds.flatMap(tabId => {
      if (tabId === sourceTabId) return []
      const page = findTabPage(tabId)
      const linkedVersion = findBibleVersion(tabId)
      const linkedText = page && measurePageText(page)
      if (!linkedText || !linkedVersion) return []
      const findVerse = (verse: number) => {
        const linkedPlace = convertPlace({ ...place, verse, version }, linkedVersion)
        return linkedPlace.chapter === place.chapter && linkedText.verses.has(linkedPlace.verse)
          ? linkedPlace.verse
          : undefined
      }
      const places: SharedPlace[] = [[text.start, linkedText.start]]
      for (const [verse, top] of text.verses) {
        const linkedVerse = findVerse(verse)
        if (linkedVerse !== undefined) places.push([top, linkedText.verses.get(linkedVerse)!])
      }
      places.push([text.end, linkedText.end])
      const getTop = (scrollTop: number) =>
        getLinkedScroll(scrollTop, places, [text, linkedText]) ?? linkedText.scrollTop
      return [{ tabId, text: linkedText, findVerse, getTop }]
    })
    return { text, linkedTexts }
  }

  const scrollLinkedText = (text: PageText, wanted: number) => {
    const top = Math.min(text.maxScroll, Math.max(0, wanted))
    if (Math.abs(top - text.scrollTop) < 1) return false
    scrollDOMTo(text.scroller, { top })
    return true
  }

  const alignLinkedBibles = useEffectEvent((sourceTabId = leadTabId) => {
    // The texts are on their way to a verse pressed
    if (glideRef.current) return false
    const measured = measureLinkedBibles(sourceTabId)
    if (!measured) return false
    const { text, linkedTexts } = measured
    let gaps = gapsRef.current
    const gapShare =
      gaps && gaps.tabId === sourceTabId ? getGapShare(gaps.scrollTop, text.scrollTop, text) : 0
    if (!gapShare) gaps = gapsRef.current = null
    gaps?.scrollTops.set(sourceTabId!, text.scrollTop)
    let hasMoved = false
    for (const { tabId, text: linkedText, getTop } of linkedTexts) {
      const top = getTop(text.scrollTop) + (gaps?.byTab.get(tabId) ?? 0) * gapShare
      if (scrollLinkedText(linkedText, top)) hasMoved = true
      gaps?.scrollTops.set(tabId, getDOMScrollTop(linkedText.scroller))
    }
    return hasMoved
  })

  /** Another text takes over: the gaps are measured from it, so that nothing moves until it does. */
  const holdGaps = useEffectEvent((sourceTabId: string | undefined) => {
    const isGliding = !!glideRef.current
    cancelAnimationFrame(glideRef.current)
    glideRef.current = 0
    const gaps = gapsRef.current
    if (!gaps || (!isGliding && gaps.tabId === sourceTabId)) return
    const measured = measureLinkedBibles(sourceTabId)
    if (!measured) {
      gapsRef.current = null
      return
    }
    const { scrollTops } = gaps
    const scrollTop = scrollTops.get(sourceTabId!) ?? measured.text.scrollTop
    gapsRef.current = {
      tabId: sourceTabId!,
      scrollTop,
      byTab: new Map(
        measured.linkedTexts.map(({ tabId, text, getTop }) => [
          tabId,
          (scrollTops.get(tabId) ?? text.scrollTop) - getTop(scrollTop),
        ])
      ),
      scrollTops,
    }
  })

  /** The texts linked to the one a verse was pressed in go to that verse. The pressed one stays. */
  const showPressedVerse = useEffectEvent((sourceTabId: string, verse: number) => {
    cancelAnimationFrame(glideRef.current)
    glideRef.current = 0
    const start = performance.now()
    const from = new Map<string, number>()
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : GLIDE_MS
    let attempts = MAX_ALIGNMENTS
    let stillFrames = 0
    // Measured again at each frame: verses take their real height once they are near the screen.
    const glide = () => {
      glideRef.current = 0
      const measured = measureLinkedBibles(sourceTabId)
      const pressed = measured && getVersePlace(measured.text, verse)
      if (!pressed) return
      const { text, linkedTexts } = measured
      const progress = duration ? Math.min(1, (performance.now() - start) / duration) : 1
      const byTab = new Map<string, number>()
      const scrollTops = new Map([[sourceTabId, text.scrollTop]])
      let hasMoved = false
      for (const { tabId, text: linkedText, findVerse, getTop } of linkedTexts) {
        const linkedVerse = findVerse(verse)
        const linkedPlace =
          linkedVerse === undefined ? undefined : getVersePlace(linkedText, linkedVerse)
        const top = linkedPlace
          ? getPressedVerseScroll(
              { ...text, verse: pressed },
              { ...linkedText, verse: linkedPlace }
            )
          : linkedText.scrollTop
        byTab.set(tabId, top - getTop(text.scrollTop))
        if (!from.has(tabId)) from.set(tabId, linkedText.scrollTop)
        const former = from.get(tabId)!
        if (scrollLinkedText(linkedText, former + (top - former) * easeOut(progress))) {
          hasMoved = true
        }
        scrollTops.set(tabId, getDOMScrollTop(linkedText.scroller))
      }
      gapsRef.current = { tabId: sourceTabId, scrollTop: text.scrollTop, byTab, scrollTops }
      stillFrames = hasMoved ? 0 : stillFrames + 1
      if (progress < 1 || (stillFrames < STILL_FRAMES && --attempts > 0))
        glideRef.current = requestAnimationFrame(glide)
    }
    glideRef.current = requestAnimationFrame(glide)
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
      const align = (attempts: number, still: number) => {
        frame = requestAnimationFrame(() => {
          const stillFrames = alignLinkedBibles(tabId) ? 0 : still + 1
          if (attempts > 1 && stillFrames < STILL_FRAMES) align(attempts - 1, stillFrames)
        })
      }
      align(MAX_ALIGNMENTS, 0)
    }
    const onWheel = (event: WheelEvent) => {
      const tabId = event.target instanceof Element ? findTabOfElement(event.target) : undefined
      wheeledRef.current = tabId ? { tabId, at: performance.now() } : null
      holdGaps(getScrolledTabId())
    }
    // Pressing a text makes it lead, and the keys scroll that one.
    // macOS turns a press with Control into a right click: no click follows
    let isControlPress = false
    const onPointerDown = (event: PointerEvent) => {
      isControlPress = event.button === 0 && event.ctrlKey
      wheeledRef.current = null
      holdGaps(event.target instanceof Element ? findTabOfElement(event.target) : undefined)
    }
    const onKey = () => {
      wheeledRef.current = null
      holdGaps(getScrolledTabId())
    }
    const onClick = (event: MouseEvent) => {
      const verse =
        event.target instanceof Element && event.target.closest<HTMLElement>('[id^="verset-"]')
      const tabId = verse && findTabOfElement(verse)
      // Words were selected by dragging over them
      if (!tabId || window.getSelection()?.isCollapsed === false) return
      showPressedVerse(tabId, Number(verse.id.replace('verset-', '')))
    }
    const onContextMenu = (event: MouseEvent) => {
      if (isControlPress) onClick(event)
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    document.addEventListener('wheel', onWheel, { capture: true, passive: true })
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('click', onClick, true)
    document.addEventListener('contextmenu', onContextMenu, true)
    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(glideRef.current)
      document.removeEventListener('scroll', onScroll, true)
      document.removeEventListener('wheel', onWheel, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('contextmenu', onContextMenu, true)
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
