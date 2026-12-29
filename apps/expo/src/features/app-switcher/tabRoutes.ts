import type { NavigableRoute } from '~navigation/publicRouteNormalization'

/**
 * Tabs side by side answer some links themselves: a verse of a text already on screen moves that
 * text. Set by the web workspace (TabRoutes.web.tsx); `true` when the link is answered.
 */
export const tabRoutes: { answer?: (route: NavigableRoute, asked: NavigableRoute) => boolean } = {}
