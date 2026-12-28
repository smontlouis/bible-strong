import { useRouterState, type RouterState } from '@tanstack/react-router'
import {
  bibleIntroductionGloss,
  parseBibleIntroductionRoute,
  parseBibleRoute,
} from '../features/bible/bibleRoutes'
import { bibleVersionPageLanguage, findBibleVersion } from '../features/bible/bibleVersions'
import { contentPathLanguage, type ContentLanguage } from '../features/resources/contentLanguages'
import en from './en'
import fr from './fr'

export type Locale = 'en' | 'fr'
type MessageKey = keyof typeof en

/** The page on screen: while the next one loads, the reader still reads this one. */
const shownPathname = (state: RouterState): string => {
  const shown = state.matches[state.matches.length - 1]?.pathname ?? state.location.pathname
  return shown.replace(/\/$/, '')
}

/** The language a page is written in: some sections exist in more than the interface. */
export function usePageLanguage(): Locale | ContentLanguage {
  const content = useRouterState({ select: state => contentPathLanguage(shownPathname(state)) })
  const locale = useCurrentLocale()
  return content ?? locale
}

export function useCurrentLocale(): Locale {
  return useRouterState({ select: (state) => {
    const pathname = shownPathname(state)
    // Preserve the language of existing legal URLs, including legacy aliases.
    if (pathname === '/politique-de-confidentialite' || pathname === '/eula') return 'fr'
    if (pathname === '/fr/privacy-policy' || pathname === '/fr/eula-en') return 'en'
    // Resource pages carry the resource language right after the family (ADR-0054).
    const resourceLanguage =
      /^\/(?:strong|dictionary|nave|commentary|timeline|atlas|kids|traditions)\/(fr|en)(?:\/|$)/u.exec(pathname)?.[1]
    if (resourceLanguage) return resourceLanguage as Locale
    if (pathname.startsWith('/bible/')) {
      const path = pathname.slice('/bible/'.length)
      const bibleRoute = parseBibleRoute(path)
      if (bibleRoute) return bibleVersionPageLanguage(bibleRoute.version, bibleRoute.gloss)
      // A book's introduction, in the language of the interlinear's glosses when read from it.
      const introduction = parseBibleIntroductionRoute(path)
      if (introduction) {
        return bibleVersionPageLanguage(introduction.version, bibleIntroductionGloss(introduction))
      }
      // `/bible/:version`, the books of a version.
      const version = findBibleVersion(path.split('/')[0])
      if (version) return bibleVersionPageLanguage(version)
    }
    return pathname === '/fr' || pathname.startsWith('/fr/') ? 'fr' : 'en'
  } })
}

export function useI18n() {
  const messages = useCurrentLocale() === 'fr' ? fr : en
  return (key: MessageKey) => messages[key]
}
