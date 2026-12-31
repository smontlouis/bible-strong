import type { HelpCard, HelpCardId, HelpFamilyId } from '@bible-strong/help-guide'
import type { ComponentProps } from 'react'
import type { FeatherIcon } from '~common/ui/Icon'
import type { GestureDemoId } from '~features/feature-onboarding/demos/gestureDemoIds'
import { ASSISTANT_PATH } from '~features/study-assistant/assistantSheetContext'

/** What the application adds to the shared guide: an icon, the drawn gestures, the screen to open. */

export const HELP_FAMILY_STYLE: Record<
  HelpFamilyId,
  { icon: ComponentProps<typeof FeatherIcon>['name']; tint: string }
> = {
  read: { icon: 'book-open', tint: 'primary' },
  study: { icon: 'layers', tint: 'quint' },
  annotate: { icon: 'edit-3', tint: 'secondary' },
  tabs: { icon: 'copy', tint: 'tertiary' },
  search: { icon: 'search', tint: 'primary' },
  listen: { icon: 'headphones', tint: 'quart' },
  daily: { icon: 'sun', tint: 'secondary' },
  journey: { icon: 'map', tint: 'success' },
  explore: { icon: 'compass', tint: 'quint' },
  kids: { icon: 'smile', tint: 'color2' },
  strobi: { icon: 'message-circle', tint: 'primary' },
  account: { icon: 'user', tint: 'tertiary' },
  desktop: { icon: 'monitor', tint: 'quint' },
}

export const HELP_CARD_DEMOS: Partial<Record<HelpCardId, readonly GestureDemoId[]>> = {
  passage: ['chapter-long-press', 'book-selector-display'],
  parallel: ['parallel-column-version', 'parallel-menu'],
  strong: ['strong-word-tap'],
  highlight: ['selection-tabs-swipe', 'color-long-press'],
  'free-mode': ['word-double-tap', 'annotation-double-tap'],
  studies: ['study-insert'],
  tabs: ['tab-bar-swipe'],
  'tab-groups': ['tab-groups-swipe'],
  listen: ['audio-swipe-up'],
}

/** The page a card is about, when it is one that opens by itself: the others start in the Bible. */
export const HELP_CARD_PATHS: Partial<Record<HelpCardId, string>> = {
  versions: '/bible-defaults',
  appearance: '/theme',
  history: '/history',
  lexicon: '/lexique',
  dictionaries: '/dictionnaire',
  nave: '/nave',
  commentaries: '/commentary-library',
  highlight: '/highlights',
  notes: '/bible-verse-notes',
  links: '/bible-verse-links',
  tags: '/tags',
  bookmarks: '/bookmarks',
  studies: '/studies',
  'share-verse': '/bible-share-options',
  export: '/import-export',
  keyboard: '/keyboard-shortcuts',
  search: '/search',
  'search-meaning': '/search',
  'search-filters': '/search',
  home: '/home',
  meditation: '/daily-reading',
  'follow-plan': '/plans',
  'create-plan': '/plan-create',
  'compose-plan': '/plan-create',
  'reading-map': '/journey',
  elsewhere: '/journey/elsewhere',
  streak: '/journey/streak',
  badges: '/journey/steps',
  cards: '/cards',
  bibleproject: '/passage-media',
  timeline: '/timeline-home',
  traditions: '/confessions',
  'kids-read': '/kids',
  'kids-find': '/kids',
  'kids-listen': '/kids',
  'kids-options': '/kids',
  'kids-offline': '/kids',
  'strobi-ask': ASSISTANT_PATH,
  'strobi-history': ASSISTANT_PATH,
  'strobi-bubble': '/strobi',
  account: '/profile',
  offline: '/downloads',
  backup: '/backup',
  premium: '/premium',
}

/** Films show in the guide's own order, those a newcomer needs first. */
const FILM_ORDER: readonly HelpCardId[] = ['verse-study', 'search', 'strobi-ask', 'kids-read']

export const orderFilms = (cards: HelpCard[]) => {
  const rank = (card: HelpCard) => {
    const index = FILM_ORDER.indexOf(card.id)
    return index === -1 ? FILM_ORDER.length : index
  }
  return cards.filter(card => card.video).sort((a, b) => rank(a) - rank(b))
}
