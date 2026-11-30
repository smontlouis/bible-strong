/**
 * « Avec Strobi » (2026-11-30): preset Strobi conversations opened from a card. Each one opens on
 * a message the app writes (free, never sent), offers a few answers under it, then runs as a
 * normal conversation in which the Worker keeps the experience's posture. The ids are stable and
 * never translated: the Worker recognises them in the request's active context
 * (`kind: 'experience'`, `sectionId: <id>`). The words live in i18n under
 * `strobiExperiences.<id>.*`.
 */

export const STROBI_EXPERIENCES_RESOURCE = 'strobi-experiences'

export const EXPERIENCE_FAMILIES = ['devotion', 'study', 'teaching'] as const
export type ExperienceFamily = (typeof EXPERIENCE_FAMILIES)[number]

/**
 * An answer offered under the opening. `send` asks it as the first question; `compose` names
 * something only the reader can give (« Mon passage »): it opens the composer, sends nothing.
 */
export type ExperienceReply = { key: string; kind: 'send' | 'compose' }

export type StrobiExperience = {
  id: StrobiExperienceId
  family: ExperienceFamily
  /**
   * Lectio and prayer start from a verse: the verse of the day, one of three suggestions, or a
   * reference the reader types. The first question goes out once a verse is chosen.
   */
  chooser: boolean
  /**
   * The reader's first answer names a passage (« Jean 1:1 », « Luc 15 »), which then goes with the
   * whole conversation. Not for a story told to children (« Jonas, 4 ans » is no chapter 4) or a
   * situation lived.
   */
  namesPassage: boolean
  replies: ExperienceReply[]
}

export const STROBI_EXPERIENCE_IDS = [
  'lectio-divina',
  'pray-passage',
  'encouragement',
  'compare-translations',
  'debated-point',
  'prepare-sermon',
  'lead-group',
  'tell-children',
] as const
export type StrobiExperienceId = (typeof STROBI_EXPERIENCE_IDS)[number]

const send = (key: string): ExperienceReply => ({ key, kind: 'send' })

export const STROBI_EXPERIENCES: readonly StrobiExperience[] = [
  { id: 'lectio-divina', family: 'devotion', chooser: true, namesPassage: true, replies: [] },
  { id: 'pray-passage', family: 'devotion', chooser: true, namesPassage: true, replies: [] },
  {
    id: 'encouragement',
    family: 'devotion',
    chooser: false,
    namesPassage: false,
    replies: [send('reply1'), send('reply2'), send('reply3')],
  },
  {
    id: 'compare-translations',
    family: 'study',
    chooser: false,
    namesPassage: true,
    replies: [send('reply1'), send('reply2'), send('reply3')],
  },
  {
    id: 'debated-point',
    family: 'study',
    chooser: false,
    namesPassage: true,
    replies: [send('reply1'), send('reply2'), send('reply3')],
  },
  {
    id: 'prepare-sermon',
    family: 'teaching',
    chooser: false,
    namesPassage: true,
    replies: [send('reply1'), send('reply2'), { key: 'reply3', kind: 'compose' }],
  },
  {
    id: 'lead-group',
    family: 'teaching',
    chooser: false,
    namesPassage: true,
    replies: [send('reply1'), send('reply2'), { key: 'reply3', kind: 'compose' }],
  },
  {
    id: 'tell-children',
    family: 'teaching',
    chooser: false,
    namesPassage: false,
    replies: [send('reply1'), send('reply2'), send('reply3')],
  },
]

/** The four the home shows, before its « Tout voir » tile. */
export const HOME_EXPERIENCE_IDS: readonly StrobiExperienceId[] = [
  'lectio-divina',
  'encouragement',
  'debated-point',
  'prepare-sermon',
]

/** The catalogue's « À la une ». */
export const FEATURED_EXPERIENCE_ID: StrobiExperienceId = 'lectio-divina'

/** The three verses « Un autre verset » suggests, in the reader's language. */
export const SUGGESTED_VERSE_KEYS = [
  'strobiExperiences.chooser.suggestion1',
  'strobiExperiences.chooser.suggestion2',
  'strobiExperiences.chooser.suggestion3',
] as const

export const isStrobiExperienceId = (value: unknown): value is StrobiExperienceId =>
  typeof value === 'string' && (STROBI_EXPERIENCE_IDS as readonly string[]).includes(value)

export const getStrobiExperience = (id: StrobiExperienceId) =>
  STROBI_EXPERIENCES.find(experience => experience.id === id)!

export const experiencesOfFamily = (family: ExperienceFamily) =>
  STROBI_EXPERIENCES.filter(experience => experience.family === family)

/** i18n keys of an experience's words. */
export const experienceKeys = (id: StrobiExperienceId) => ({
  title: `strobiExperiences.${id}.title`,
  lines: [`strobiExperiences.${id}.line1`, `strobiExperiences.${id}.line2`],
})
export const replyKey = (id: StrobiExperienceId, reply: ExperienceReply) =>
  `strobiExperiences.${id}.${reply.key}`
export const familyKey = (family: ExperienceFamily) => `strobiExperiences.family.${family}`
