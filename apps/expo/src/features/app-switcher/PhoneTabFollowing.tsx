import { useEffect, useEffectEvent } from 'react'
import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import type { NavigableRoute } from '~navigation/publicRouteNormalization'
import { getTabChain, isBibleText } from '~state/tabFollowing'
import {
  activeGroupAtom,
  activeTabIdAtom,
  keptTogetherAtom,
  leadTabIdAtom,
  showTextVerseAtom,
} from '~state/tabs'
import { createRouteTab } from './routeTab'
import { tabRoutes } from './tabRoutes'
import { findTextShowing, getAskedVerse } from './textShowing'
import { useTabFollowing } from './useTabFollowing'

/**
 * Where Tabs are read one at a time (a phone), those kept with a text follow it out of sight: the
 * reader finds them where the text is, and the text where they are.
 */
export default function PhoneTabFollowing() {
  return useAtomValue(keptTogetherAtom) ? <Following /> : null
}

function Following() {
  const store = useStore()
  const leadTabId = useAtomValue(leadTabIdAtom)
  const rememberLead = useSetAtom(leadTabIdAtom)
  useTabFollowing(true)

  // Another kind of Tab may become active: the text last read still leads.
  useEffect(() => {
    rememberLead()
  }, [leadTabId, rememberLead])

  // A verse pressed in a Tab that follows opens in its sheet, and its text goes there behind it.
  const bringText = useEffectEvent((route: NavigableRoute, asked: NavigableRoute) => {
    const group = store.get(activeGroupAtom)
    const activeTabId = store.get(activeTabIdAtom)
    const lead = group.tabs.find(({ id }) => id === leadTabId)
    if (!isBibleText(lead) || lead.id === activeTabId) return
    if (getTabChain(group, activeTabId) !== 'on') return
    const tab = createRouteTab(route)
    if (!isBibleText(tab)) return
    const verse = getAskedVerse(tab, asked)
    const shown = verse > 0 && findTextShowing([lead], tab, verse, asked)
    if (shown) store.set(showTextVerseAtom, { tabId: lead.id, verse: shown.verse })
  })
  useEffect(() => {
    tabRoutes.answer = (route, asked) => {
      bringText(route, asked)
      return false
    }
    return () => {
      tabRoutes.answer = undefined
    }
  }, [])
  return null
}
