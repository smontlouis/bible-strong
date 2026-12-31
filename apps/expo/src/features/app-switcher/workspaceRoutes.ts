export const workspacePagePath = { home: '/home', settings: '/more' } as const

/**
 * Whether a route of the root stack changes at once, without sliding: beside the sidebar, Home and
 * the settings stand next to the tabs, not above them. A slide would also hold back the next choice
 * in the sidebar until it ends.
 */
export const isSidebarPage = (routeName: string, isWide: boolean) =>
  isWide && (routeName === 'home' || routeName === 'more')
const signInPaths = new Set(['/login', '/register', '/forgot-password'])

/** The sign-in page, whichever step it opens on: Strobi stands there already, without its bubble. */
export const isSignInPath = (path: string) => signInPaths.has(path)

const settingsPaths = new Set([
  '/more',
  '/theme',
  '/keyboard-shortcuts',
  '/feature-guides',
  '/guide',
  '/guide-family',
  '/guide-card',
  '/resource-language',
  '/bible-defaults',
  '/bible-share-options',
  '/profile',
  ...signInPaths,
  '/faq',
  '/news',
  '/manifesto',
  '/support',
  '/backup',
  '/automatic-backups',
  '/import-export',
])

export function getWorkspacePageForPath(path: string): 'home' | 'settings' | null {
  if (path === '/home') return 'home'
  return settingsPaths.has(path) ? 'settings' : null
}

/** A verse meditation or a book's day as stories (`DailyStoryScreen`). */
export const DAILY_STORY_PATH = '/daily-story'
