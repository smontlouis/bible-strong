import { useEffect, useEffectEvent } from 'react'
import { useStore } from 'jotai/react'
import { useStore as useReduxStore } from 'react-redux'
import type { RootState } from '~redux/modules/reducer'
import { useTranslation } from 'react-i18next'
import { findPageVerse } from '~features/bible/BibleDOM/biblePage'
import { toast } from '~helpers/toast'
import type { NavigableRoute } from '~navigation/publicRouteNormalization'
import { useWorkspaceRoutePanel } from '~navigation/useWorkspaceRoutePanel'
import { getBibleContextDisplayMode } from '~state/bibleTabRecipes'
import { convertPlace, isBibleText } from '~state/tabFollowing'
import { chooseInList } from '~state/tabLists'
import {
  activeGroupAtom,
  addTabBehindAtom,
  chooseInListAtom,
  leadTabIdAtom,
  pressedWordAtom,
  tabsAtom,
  updateActiveGroupAtom,
  visibleTabIdsAtom,
  type BibleTab,
} from '~state/tabs'
import { isNewTabPress } from './newTabPress'
import { createRouteTab, nameTab } from './routeTab'
import { findTabPage, isTabOnScreen } from './tabPages.web'
import { showsAskedVersion, tabRoutes } from './tabRoutes'

/**
 * What the Tabs do with a link before it opens in the side panel: pressed with ⌘ or Ctrl it opens in
 * a Tab behind, what is chosen in a list takes its place in the Tab, and a verse of a chapter on
 * screen, in the version it is asked in, is shown there.
 */
export default function TabRoutes() {
  const store = useStore()
  const reduxStore = useReduxStore<RootState>()
  const { t } = useTranslation()

  const showVerse = (tab: BibleTab, verse: number, route: NavigableRoute) => {
    const { selectedBook, selectedChapter, selectedVersion } = tab.data
    const asked = { book: selectedBook.Numero, chapter: selectedChapter, verse }
    const group = store.get(activeGroupAtom)
    const leadTabId = store.get(leadTabIdAtom)
    const visibleTabIds = store.get(visibleTabIdsAtom)
    const texts = group.tabs
      .filter(isBibleText)
      .filter(({ id }) => visibleTabIds.includes(id) && isTabOnScreen(id))
      .sort((a, b) => Number(b.id === leadTabId) - Number(a.id === leadTabId))
    for (const text of texts) {
      const place = convertPlace({ ...asked, version: selectedVersion }, text.data.selectedVersion)
      if (
        !showsAskedVersion(text.data, route) ||
        getBibleContextDisplayMode(text.data) !== 'fullChapter' ||
        text.data.selectedBook.Numero !== place.book ||
        text.data.selectedChapter !== place.chapter
      ) {
        continue
      }
      if (text.data.selectedVerse === place.verse) {
        const element = findPageVerse(findTabPage(text.id), `verset-${place.verse}`)
        element?.scrollIntoView({ block: 'center' })
        return true
      }
      store.set(updateActiveGroupAtom, current => ({
        ...current,
        tabs: current.tabs.map(candidate =>
          candidate.id === text.id && candidate.type === 'bible'
            ? {
                ...candidate,
                data: {
                  ...candidate.data,
                  selectedVerse: place.verse,
                  temp: { ...candidate.data.temp, selectedVerse: place.verse },
                },
              }
            : candidate
        ),
      }))
      return true
    }
    return false
  }

  const answer = useEffectEvent(
    (route: NavigableRoute, asked: NavigableRoute, listTabId?: string) => {
      const tab = createRouteTab(route)
      if (!tab) return false
      if (isNewTabPress()) {
        store.set(addTabBehindAtom, nameTab(tab, reduxStore.getState().user.bible))
        toast.success(t('tabs.openedInNewTab'))
        return true
      }
      const list = store.get(tabsAtom).find(({ id }) => id === listTabId)
      const { sectionId, focusVerse } = asked.params ?? {}
      const chosen = list && chooseInList(list, tab, !!(sectionId || focusVerse))
      if (chosen) {
        store.set(chooseInListAtom, nameTab(chosen, reduxStore.getState().user.bible))
        return true
      }
      if (!isBibleText(tab)) return false
      const verse = Number(tab.data.focusVerses?.[0] ?? asked.params?.verse)
      return verse > 0 && showVerse(tab, verse, asked)
    }
  )

  useEffect(() => {
    tabRoutes.answer = (route, asked, listTabId) => answer(route, asked, listTabId)
    return () => {
      tabRoutes.answer = undefined
    }
  }, [])

  // The word stays marked in the text as long as something shows it.
  const { open } = useWorkspaceRoutePanel()
  useEffect(() => {
    if (!open && store.get(pressedWordAtom)?.isFollowed === false) store.set(pressedWordAtom, null)
  }, [open, store])
  return null
}
