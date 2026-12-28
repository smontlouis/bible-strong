import type { ResourceLanguage } from './publicSite'

export type ResourceSectionKey =
  | 'bible'
  | 'strong'
  | 'dictionary'
  | 'nave'
  | 'commentary'
  | 'timeline'
  | 'atlas'
  | 'confessions'
  | 'kids'

/** The sections whose pages are framed by `ResourceShell`; those in seven languages have a frame of their own. */
export type InvitedSectionKey = Exclude<ResourceSectionKey, 'confessions' | 'kids'>

export type ResourceSection = {
  key: ResourceSectionKey
  label: Record<ResourceLanguage, string>
  /** What a reader finds there, for hubs. */
  summary: Record<ResourceLanguage, string>
  /** The same in a few words, for a tile of the menu. */
  short: Record<ResourceLanguage, string>
  /** The entry page of the section in a language. */
  path: (language: ResourceLanguage) => string
}

/** The public resource families of the site, in the order they are offered. */
export const RESOURCE_SECTIONS: readonly ResourceSection[] = [
  {
    key: 'bible',
    label: { fr: 'Bible', en: 'Bible' },
    summary: {
      fr: 'Lire la Bible dans plus de 40 versions',
      en: 'Read the Bible in more than 40 versions',
    },
    short: {
      fr: 'Lire la Bible dans plus de 40 versions',
      en: 'Read the Bible in more than 40 versions',
    },
    // The Bible entry has no resource language of its own: it follows the site locale.
    path: language => (language === 'fr' ? '/fr/bible' : '/bible'),
  },
  {
    key: 'strong',
    label: { fr: 'Lexique', en: 'Lexicon' },
    summary: {
      fr: 'Les mots hébreux et grecs et leurs numéros Strong',
      en: 'Hebrew and Greek words and their Strong’s numbers',
    },
    short: { fr: 'Les mots hébreux et grecs', en: 'Hebrew and Greek words' },
    path: language => `/strong/${language}`,
  },
  {
    key: 'dictionary',
    label: { fr: 'Dictionnaire', en: 'Dictionary' },
    summary: {
      fr: 'Personnes, lieux et notions bibliques',
      en: 'Biblical people, places and notions',
    },
    short: { fr: 'Personnes, lieux et notions', en: 'People, places and notions' },
    path: language => `/dictionary/${language}`,
  },
  {
    key: 'nave',
    label: { fr: 'Thèmes', en: 'Topics' },
    summary: {
      fr: 'La Bible par thèmes, d’après Nave',
      en: 'The Bible by topic, after Nave',
    },
    short: { fr: 'La Bible par thèmes', en: 'The Bible by topic' },
    path: language => `/nave/${language}`,
  },
  {
    key: 'commentary',
    label: { fr: 'Commentaires', en: 'Commentaries' },
    summary: {
      fr: 'Les commentaires bibliques, chapitre par chapitre',
      en: 'Bible commentaries, chapter by chapter',
    },
    short: { fr: 'Chapitre par chapitre', en: 'Chapter by chapter' },
    path: language => `/commentary/${language}`,
  },
  {
    key: 'timeline',
    label: { fr: 'Chronologie', en: 'Timeline' },
    summary: {
      fr: 'Les événements de l’histoire biblique',
      en: 'The events of biblical history',
    },
    short: { fr: 'L’histoire biblique', en: 'Biblical history' },
    path: language => `/timeline/${language}`,
  },
  {
    key: 'atlas',
    label: { fr: 'Atlas', en: 'Atlas' },
    summary: {
      fr: 'Les personnages, les lieux et les peuples de la Bible',
      en: 'The people, places and nations of the Bible',
    },
    short: { fr: 'Personnages, lieux et peuples', en: 'People, places and nations' },
    path: language => `/atlas/${language}`,
  },
  {
    key: 'confessions',
    label: { fr: 'Traditions', en: 'Traditions' },
    summary: {
      fr: 'Ce que croit chaque tradition chrétienne, d’après ses textes',
      en: 'What each Christian tradition believes, from its own texts',
    },
    short: { fr: 'Ce que croit chaque Église', en: 'What each Church believes' },
    path: language => `/traditions/${language}`,
  },
  {
    key: 'kids',
    label: { fr: 'Enfants', en: 'Kids' },
    summary: {
      fr: 'Les histoires de la Bible racontées aux enfants, illustrées',
      en: 'The stories of the Bible told to children, illustrated',
    },
    short: { fr: 'Histoires illustrées', en: 'Illustrated stories' },
    path: language => `/kids/${language}`,
  },
]

export const resourceSection = (key: ResourceSectionKey): ResourceSection => {
  const section = RESOURCE_SECTIONS.find(candidate => candidate.key === key)
  if (!section) throw new Error(`RESOURCE_SECTION_UNKNOWN:${key}`)
  return section
}
