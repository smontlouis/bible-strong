import type { NavigableRoute } from '~navigation/publicRouteNormalization'
import type { BibleTab } from '~state/tabs'

/**
 * Tabs side by side answer some links themselves: a verse of a text already on screen moves that
 * text, and what is chosen in the list of a Tab (`listTabId`) takes the place of that list. Set by
 * the web workspace (TabRoutes.web.tsx) and by the phone's (PhoneTabFollowing.tsx); `true` when the
 * link is answered and nothing has to open.
 */
export const tabRoutes: {
  answer?: (route: NavigableRoute, asked: NavigableRoute, listTabId?: string) => boolean
} = {}

/**
 * Whether a text on screen can show a verse asked in a version: it displays it, alone or beside
 * others. A link that names no version (a reference in a commentary) is read in any of them.
 */
export const showsAskedVersion = (
  { selectedVersion, parallelVersions }: BibleTab['data'],
  asked: NavigableRoute
) => {
  const version = asked.params?.version
  return !version || [selectedVersion, ...parallelVersions].some(shown => shown === version)
}
