import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import {
  findPageVerse,
  findPageVerses,
  getPageReadingLine,
  getPageScroller,
} from '~features/bible/BibleDOM/biblePage'
import { getDOMScrollTop, scrollDOMTo } from '~features/bible/BibleDOM/domScroll'
import {
  findReadingAnchor,
  findReadVerse,
  getReadingAnchorOffset,
} from '~features/bible/BibleDOM/readingAnchor'
import { parseCommentaryProjectionId } from '~features/commentaries/commentarySelection'
import { findNearestCommentarySection } from '~features/commentaries/commentaryResourceNavigation'
import { useResourceAccess } from '~features/resources/resourceAccess'
import { staticResourceQueryOptions } from '~helpers/queryOptions'
import {
  convertPlace,
  followChanges,
  followPlace,
  followsVerses,
  getTabChain,
  isLinkedBible,
} from '~state/tabFollowing'
import { getTableTabIds } from '~state/tabTables'
import {
  activeGroupAtom,
  activeTabTableAtom,
  leadPlaceAtom,
  leadTabIdAtom,
  readVersesAtom,
  updateActiveGroupAtom,
  visibleTabIdsAtom,
  type CommentaryResourceTab,
} from '~state/tabs'
import ReadVerseMark from './ReadVerseMark.web'
import { findTabOfElement, findTabPage } from './tabPages.web'

/** The commentaries change once the text stops, not at each verse going by. */
const SCROLL_END_MS = 250
/** A verse pressed stays the one followed until the text moves away from it. */
const PRESSED_VERSE_HOLD_MS = 900
const PRESSED_VERSE_HOLD_PX = 120
/** A text goes on gliding a little after the last move of the wheel. */
const WHEEL_HOLD_MS = 600
/** A verse gone to stands a little under the header (BibleDOMComponent): it is the one read. */
const VERSE_AIR = 16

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
  const pressedRef = useRef<{ tabId: string; at: number; top: number } | null>(null)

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

  // What follows verse by verse: at the lead's place, and as soon as a chain is restored.
  const offKey = table?.off?.join()
  const memberKey = table && getTableTabIds(table).join()
  const tableId = table?.id
  useEffect(() => {
    if (tableId && place) updateGroup(current => followPlace(current, tableId, place))
  }, [tableId, memberKey, offKey, place, updateGroup])

  // The bar beside the verse goes with the scroll, before the commentaries change.
  const [passing, setPassing] = useState<{ key: string; verse: number } | null>(null)
  const passingKey = `${leadTabId}-${place?.book}-${place?.chapter}`
  const markPassingVerse = useEffectEvent(() => {
    const page = leadTabId && findTabPage(leadTabId)
    if (!page || pressedRef.current?.tabId === leadTabId) return
    const verse = findReadVerse(findPageVerses(page), getPageReadingLine(page) + VERSE_AIR)
    if (verse) setPassing({ key: passingKey, verse })
  })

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

  const rememberVerse = useEffectEvent((verse: number) => {
    if (!leadTabId || !place || !Number.isFinite(verse) || verse < 1) return
    store.set(readVersesAtom, {
      ...store.get(readVersesAtom),
      [leadTabId]: { book: place.book, chapter: place.chapter, verse },
    })
  })

  const readVerseOnScreen = useEffectEvent(() => {
    setPassing(null)
    const page = leadTabId && findTabPage(leadTabId)
    if (!page) return
    const pressed = pressedRef.current
    if (pressed?.tabId === leadTabId) {
      const top = getDOMScrollTop(getPageScroller(page))
      const isRecent = performance.now() - pressed.at < PRESSED_VERSE_HOLD_MS
      // The reader brings the verse pressed to the middle by itself: that is still this verse.
      if (isRecent) pressed.top = top
      if (isRecent || Math.abs(top - pressed.top) < PRESSED_VERSE_HOLD_PX) return
      pressedRef.current = null
    }
    const verse = findReadVerse(findPageVerses(page), getPageReadingLine(page) + VERSE_AIR)
    if (verse) rememberVerse(verse)
  })

  const pressVerse = useEffectEvent((element: Element) => {
    const page = leadTabId && findTabPage(leadTabId)
    if (!page || !page.contains(element)) return
    const verse = element.closest<HTMLElement>('[id^="verset-"]')
    if (!verse) return
    pressedRef.current = {
      tabId: leadTabId,
      at: performance.now(),
      top: getDOMScrollTop(getPageScroller(page)),
    }
    rememberVerse(Number(verse.id.replace('verset-', '')))
  })

  useEffect(() => {
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const onScroll = (event: Event) => {
      const tabId = getScrolledTabId()
      const page = tabId && findTabPage(tabId)
      if (!page || event.target !== getPageScroller(page)) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        alignLinkedBibles(tabId)
        markPassingVerse()
      })
      clearTimeout(timer)
      timer = setTimeout(readVerseOnScreen, SCROLL_END_MS)
    }
    const onWheel = (event: WheelEvent) => {
      const tabId = event.target instanceof Element ? findTabOfElement(event.target) : undefined
      wheeledRef.current = tabId ? { tabId, at: performance.now() } : null
    }
    // Pressing a text makes it lead, and the keys scroll that one.
    const forgetWheel = () => {
      wheeledRef.current = null
    }
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element) pressVerse(event.target)
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    document.addEventListener('wheel', onWheel, { capture: true, passive: true })
    document.addEventListener('pointerdown', forgetWheel, true)
    document.addEventListener('keydown', forgetWheel, true)
    document.addEventListener('click', onClick, true)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      document.removeEventListener('scroll', onScroll, true)
      document.removeEventListener('wheel', onWheel, true)
      document.removeEventListener('pointerdown', forgetWheel, true)
      document.removeEventListener('keydown', forgetWheel, true)
      document.removeEventListener('click', onClick, true)
    }
  }, [leadTabId])

  // A text may have been scrolled before it was pressed, and led.
  useEffect(() => readVerseOnScreen(), [leadTabId])

  // Just linked, or just laid: level with the lead once its own text is on screen.
  const linkedKey = linkedTabIds.join()
  useEffect(() => {
    if (!linkedKey) return
    const timers = [100, 700].map(delay => setTimeout(() => alignLinkedBibles(), delay))
    return () => timers.forEach(clearTimeout)
  }, [linkedKey, leadTabId, place?.chapter, place?.book])

  if (!table || !place) return null
  // The bar tells where the others are: with nothing that follows verse by verse, it says nothing.
  const isFollowed = group.tabs.some(
    tab =>
      visibleTabIds.includes(tab.id) &&
      (linkedTabIds.includes(tab.id) || (followsVerses(tab) && getTabChain(group, tab.id) === 'on'))
  )
  const markedTabs = leadTabId && isFollowed ? [leadTabId, ...linkedTabIds] : []
  const markedVerse = passing?.key === passingKey ? passing.verse : place.verse
  const marks = markedTabs.map(tabId => {
    const tab = group.tabs.find(candidate => candidate.id === tabId)
    if (tab?.type !== 'bible') return null
    const { verse } = convertPlace({ ...place, verse: markedVerse }, tab.data.selectedVersion)
    return (
      <ReadVerseMark
        key={`${tabId}-${tab.data.selectedVersion}-${place.book}-${place.chapter}`}
        tabId={tabId}
        verse={verse}
      />
    )
  })
  const sections = group.tabs.map(tab =>
    tab.type === 'commentary-resource' &&
    getTableTabIds(table).includes(tab.id) &&
    tab.data.book === place.book &&
    tab.data.chapter === place.chapter &&
    !table.off?.includes(tab.id) ? (
      <CommentarySection key={tab.id} tab={tab} verse={place.verse} />
    ) : null
  )
  return (
    <>
      {marks}
      {sections}
    </>
  )
}

/** Opens a commentary that follows on the section of the verse, once its chapter is read. */
function CommentarySection({ tab, verse }: { tab: CommentaryResourceTab; verse: number }) {
  const resources = useResourceAccess()
  const updateGroup = useSetAtom(updateActiveGroupAtom)
  const { projectionId, book, chapter } = tab.data
  const projection = parseCommentaryProjectionId(projectionId)
  const { data } = useQuery({
    queryKey: ['commentary-resource-chapter', projection?.projectionId, book, chapter],
    queryFn: () =>
      resources.commentary.loadResourceChapter({
        resourceId: projection!.resourceId,
        language: projection!.language,
        book,
        chapter,
      }),
    enabled: Boolean(projection),
    networkMode: 'always',
    retry: false,
    ...staticResourceQueryOptions,
  })
  const sectionId = data && findNearestCommentarySection(data.sections, verse)?.id
  const tabId = tab.id
  useEffect(() => {
    if (!sectionId) return
    updateGroup(group => {
      const isElsewhere = group.tabs.some(
        candidate =>
          candidate.id === tabId &&
          candidate.type === 'commentary-resource' &&
          candidate.data.book === book &&
          candidate.data.chapter === chapter &&
          candidate.data.sectionId !== sectionId
      )
      if (!isElsewhere) return group
      return {
        ...group,
        tabs: group.tabs.map(candidate =>
          candidate.id === tabId && candidate.type === 'commentary-resource'
            ? { ...candidate, data: { ...candidate.data, sectionId } }
            : candidate
        ),
      }
    })
  }, [tabId, sectionId, book, chapter, updateGroup])
  return null
}
