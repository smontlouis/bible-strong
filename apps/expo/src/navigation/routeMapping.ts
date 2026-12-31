/**
 * Route mapping utility for migration from React Navigation to Expo Router
 * Maps old screen names to new Expo Router paths
 */

import { MainStackProps } from './type'

/**
 * Maps React Navigation screen names to Expo Router paths
 */
export const routeMapping: Record<keyof MainStackProps, string> = {
  AppSwitcher: '/',
  More: '/more',
  Home: '/home',
  Profile: '/profile',
  VersionSelector: '/version-selector',
  BibleVerseDetail: '/bible-verse-detail',
  BibleVerseNotes: '/bible-verse-notes',
  Note: '/note',
  BibleVerseLinks: '/bible-verse-links',
  Highlights: '/highlights',
  Strong: '/strong',
  DictionnaireVerseDetail: '/dictionnaire-verse-detail',
  ConcordanceByBook: '/concordance-by-book',
  BibleView: '/bible-view',
  BibleCompareVerses: '/bible-compare-verses',
  Studies: '/studies',
  Lexique: '/lexique',
  EditStudy: '/edit-study',
  DictionnaryDetail: '/dictionnary-detail',
  Login: '/login',
  Support: '/support',
  Premium: '/premium',
  Strobi: '/strobi',
  ImportExport: '/import-export',
  Backup: '/backup',
  AutomaticBackups: '/automatic-backups',
  Pericope: '/pericope',
  History: '/history',
  Tags: '/tags',
  Bookmarks: '/bookmarks',
  Tag: '/tag',
  Downloads: '/downloads',
  Search: '/search',
  LocalSearch: '/local-search',
  Register: '/register',
  ForgotPassword: '/forgot-password',
  Dictionnaire: '/dictionnaire',
  FAQ: '/faq',
  Guide: '/guide',
  News: '/news',
  Manifesto: '/manifesto',
  Nave: '/nave',
  NaveDetail: '/nave-detail',
  ToggleCompareVerses: '/toggle-compare-verses',
  Plan: '/plan',
  Plans: '/plans',
  PlanSlice: '/plan-slice',
  Timeline: '/timeline',
  TimelineHome: '/timeline-home',
  Event: '/event',
  Meditation: '/meditation',
  Concordance: '/concordance',
  Commentaries: '/commentaries',
  CommentaryLibrary: '/commentary-library',
  CommentaryChapter: '/commentary-chapter',
  CommentaryEntry: '/commentary-entry',
  BibleShareOptions: '/bible-share-options',
  ResourceLanguage: '/resource-language',
  BibleDefaults: '/bible-defaults',
  Theme: '/theme',
  KeyboardShortcuts: '/keyboard-shortcuts',
  FeatureGuides: '/feature-guides',
  WordAnnotations: '/word-annotations',
  EntityRelations: '/entity-relations',
}

/**
 * Gets the Expo Router path for a given screen name
 */
export function getRoutePath<T extends keyof MainStackProps>(screenName: T): string {
  return routeMapping[screenName]
}

/**
 * Gets the screen name from an Expo Router path
 */
export function getScreenName(path: string): keyof MainStackProps | undefined {
  const entries = Object.entries(routeMapping)
  const found = entries.find(([_, routePath]) => routePath === path)
  return found ? (found[0] as keyof MainStackProps) : undefined
}

/**
 * Type-safe navigation helper that converts screen name and params to Expo Router format
 */
export function toExpoRoute<T extends keyof MainStackProps>(
  screenName: T,
  params?: MainStackProps[T]
): { pathname: string; params?: MainStackProps[T] } {
  return {
    pathname: routeMapping[screenName],
    params,
  }
}
