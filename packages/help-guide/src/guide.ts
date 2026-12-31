/**
 * The guide: every thing a reader can do in Bible Strong, one card each. This file says what the
 * cards are and what goes with them; their words are in `content/<language>.md`.
 */

export const HELP_FAMILY_IDS = [
  'read',
  'study',
  'annotate',
  'tabs',
  'search',
  'listen',
  'daily',
  'journey',
  'explore',
  'kids',
  'strobi',
  'account',
  'desktop',
] as const

export type HelpFamilyId = (typeof HELP_FAMILY_IDS)[number]

/** Where a feature exists, when it is not everywhere. */
export type HelpPlace = 'phone' | 'foldable' | 'large-screen' | 'app' | 'computer' | 'mac'

/** What a feature asks for: Premium, for all of it or for more of it, or a free account. */
export type HelpNeed = 'premium' | 'premium-more' | 'account'

type CardFacts = {
  /**
   * `image`: a picture of the app on a phone. `wide-image`: on a large screen. `video`: a short
   * film. `drawing`: gestures the app draws.
   */
  media?: readonly ('image' | 'wide-image' | 'video' | 'drawing')[]
  places?: readonly HelpPlace[]
  needs?: readonly HelpNeed[]
  /** Cards to read next. */
  related?: readonly string[]
}

const FACTS = {
  read: {
    passage: { media: ['drawing', 'image'], related: ['versions', 'search', 'tabs'] },
    versions: { media: ['image'], related: ['parallel', 'compare', 'offline'] },
    parallel: { media: ['drawing', 'image'], related: ['versions', 'compare'] },
    appearance: { media: ['image'], related: ['reading-mode', 'inline-help'] },
    'reading-mode': { media: ['image'], related: ['open-book', 'appearance'] },
    'open-book': { media: ['image'], places: ['foldable'], related: ['reading-mode'] },
    focus: { media: ['image'], related: ['verse-study', 'highlight'] },
    introductions: { media: ['image'], related: ['strobi-intro', 'bibleproject'] },
    'chapter-entities': { media: ['image'], related: ['entities', 'map'] },
    'inline-help': { media: ['image'], related: ['commentaries', 'appearance'] },
    history: { media: ['image'], related: ['reading-map', 'bookmarks'] },
  },
  study: {
    'verse-study': { media: ['video'], related: ['compare', 'strong', 'commentaries'] },
    compare: { media: ['image'], related: ['parallel', 'verse-study'] },
    strong: { media: ['drawing', 'image'], related: ['word', 'interlinear', 'concordance'] },
    interlinear: { media: ['image'], related: ['strong', 'word'] },
    word: { media: ['image'], related: ['concordance', 'lexicon'] },
    concordance: { media: ['image'], related: ['word', 'search'] },
    lexicon: { media: ['image'], related: ['word', 'dictionaries'] },
    dictionaries: { media: ['image'], related: ['nave', 'entities'] },
    nave: { media: ['image'], related: ['search-meaning', 'dictionaries'] },
    commentaries: { media: ['image'], related: ['inline-help', 'traditions'] },
    entities: { media: ['image'], related: ['map', 'cards', 'timeline'] },
    map: { media: ['image'], related: ['entities', 'chapter-entities'] },
  },
  annotate: {
    highlight: { media: ['drawing', 'image'], related: ['free-mode', 'tags', 'notes'] },
    'free-mode': { media: ['drawing', 'image'], related: ['highlight', 'notes'] },
    notes: { media: ['image'], related: ['tags', 'relations', 'studies'] },
    links: { media: ['image'], related: ['notes', 'relations'] },
    tags: { media: ['image'], related: ['tab-groups', 'highlight'] },
    bookmarks: { media: ['image'], related: ['home', 'history'] },
    relations: { media: ['image'], related: ['notes', 'tags'] },
    studies: {
      media: ['drawing', 'image'],
      needs: ['account'],
      related: ['publish-study', 'notes'],
    },
    'publish-study': { media: ['image'], needs: ['account'], related: ['studies', 'export'] },
    'share-verse': { media: ['image'], related: ['verse-of-day', 'export'] },
    export: { media: ['image'], related: ['backup', 'publish-study'] },
  },
  tabs: {
    tabs: { media: ['drawing', 'image'], related: ['tab-groups', 'sidebar'] },
    'tab-groups': { media: ['drawing', 'image'], related: ['tabs', 'tags'] },
    sidebar: { media: ['wide-image'], places: ['large-screen'], related: ['tabs', 'keyboard'] },
    keyboard: { media: ['video'], places: ['computer'], related: ['sidebar', 'desktop-app'] },
  },
  search: {
    search: { media: ['video'], related: ['search-meaning', 'search-filters'] },
    'search-meaning': { media: ['image'], related: ['search', 'nave'] },
    'search-filters': { media: ['image'], related: ['search', 'concordance'] },
  },
  listen: {
    listen: { media: ['drawing', 'image'], related: ['voices', 'player-options'] },
    voices: { media: ['image'], related: ['listen', 'music'] },
    'player-options': { media: ['image'], related: ['listen', 'music'] },
    music: { media: ['image'], related: ['listen', 'voices'] },
  },
  daily: {
    home: { media: ['image'], related: ['verse-of-day', 'meditation'] },
    'verse-of-day': { media: ['image'], related: ['meditation', 'share-verse'] },
    meditation: { media: ['video'], related: ['reminders', 'follow-plan'] },
    reminders: { media: ['image'], places: ['app'], related: ['meditation', 'streak'] },
    'follow-plan': { media: ['image'], related: ['create-plan', 'reading-map'] },
    'create-plan': { media: ['image'], related: ['compose-plan', 'follow-plan'] },
    'compose-plan': { media: ['video'], related: ['create-plan', 'follow-plan'] },
  },
  journey: {
    'reading-map': { media: ['video'], related: ['elsewhere', 'streak', 'badges'] },
    elsewhere: { media: ['image'], related: ['reading-map', 'streak'] },
    streak: { media: ['image'], related: ['badges', 'reminders'] },
    badges: { media: ['image'], related: ['streak', 'cards'] },
    cards: { media: ['image'], related: ['entities', 'badges'] },
  },
  explore: {
    bibleproject: { media: ['image'], related: ['introductions', 'timeline'] },
    timeline: { media: ['video'], related: ['entities', 'map'] },
    traditions: { media: ['video'], related: ['commentaries', 'strobi-with'] },
  },
  kids: {
    'kids-read': { media: ['video'], related: ['kids-find', 'kids-listen'] },
    'kids-find': { media: ['image'], related: ['kids-read', 'kids-options'] },
    'kids-listen': {
      media: ['video'],
      needs: ['premium-more'],
      related: ['kids-options', 'premium'],
    },
    'kids-options': { media: ['image'], related: ['kids-read', 'kids-listen'] },
    'kids-offline': { media: ['image'], places: ['app'], related: ['offline', 'kids-listen'] },
  },
  strobi: {
    'strobi-ask': {
      media: ['video'],
      needs: ['account', 'premium-more'],
      related: ['strobi-context', 'strobi-with', 'premium'],
    },
    'strobi-context': { media: ['image'], needs: ['account'], related: ['strobi-ask'] },
    'strobi-explain': {
      media: ['image'],
      needs: ['account'],
      related: ['strobi-intro', 'verse-study'],
    },
    'strobi-intro': {
      media: ['image'],
      needs: ['account'],
      related: ['introductions', 'strobi-explain'],
    },
    'strobi-with': { media: ['image'], needs: ['account'], related: ['strobi-ask', 'meditation'] },
    'strobi-history': { media: ['image'], needs: ['account'], related: ['strobi-ask'] },
    'strobi-bubble': { media: ['image'], related: ['strobi-ask', 'reading-mode'] },
  },
  account: {
    account: { media: ['image'], related: ['backup', 'studies'] },
    offline: { media: ['image'], places: ['app'], related: ['versions', 'kids-offline'] },
    backup: { media: ['image'], places: ['phone'], related: ['account', 'export'] },
    languages: { media: ['image'], related: ['versions'] },
    premium: { media: ['image'], related: ['strobi-ask', 'kids-listen'] },
  },
  desktop: {
    'desktop-app': { media: ['wide-image'], places: ['computer'], related: ['keyboard', 'offline'] },
    'mac-service': { places: ['mac'], related: ['desktop-app', 'keyboard'] },
    site: { media: ['wide-image'], related: ['share-verse', 'desktop-app'] },
  },
} as const satisfies Record<HelpFamilyId, Record<string, CardFacts>>

type CardIdOf<Family> = Family extends keyof typeof FACTS ? keyof (typeof FACTS)[Family] : never
export type HelpCardId = CardIdOf<HelpFamilyId>

export type HelpCardFacts = {
  id: HelpCardId
  family: HelpFamilyId
  /** The shape of the card's picture; null without one. */
  image: 'phone' | 'wide' | null
  video: boolean
  drawing: boolean
  places: readonly HelpPlace[]
  needs: readonly HelpNeed[]
  related: readonly HelpCardId[]
}

export const HELP_CARDS: readonly HelpCardFacts[] = HELP_FAMILY_IDS.flatMap(family =>
  Object.entries(FACTS[family] as Record<string, CardFacts>).map(([id, facts]) => ({
    id: id as HelpCardId,
    family,
    image: facts.media?.includes('wide-image')
      ? 'wide'
      : facts.media?.includes('image')
        ? 'phone'
        : null,
    video: facts.media?.includes('video') ?? false,
    drawing: facts.media?.includes('drawing') ?? false,
    places: facts.places ?? [],
    needs: facts.needs ?? [],
    related: (facts.related ?? []) as readonly HelpCardId[],
  }))
)
