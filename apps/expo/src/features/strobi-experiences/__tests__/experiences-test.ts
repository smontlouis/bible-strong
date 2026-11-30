import fr from '../../../../i18n/locales/fr/translation.json'
import en from '../../../../i18n/locales/en/translation.json'
import {
  EXPERIENCE_FAMILIES,
  experienceKeys,
  experiencesOfFamily,
  familyKey,
  FEATURED_EXPERIENCE_ID,
  getStrobiExperience,
  HOME_EXPERIENCE_IDS,
  isStrobiExperienceId,
  replyKey,
  STROBI_EXPERIENCE_IDS,
  STROBI_EXPERIENCES,
  SUGGESTED_VERSE_KEYS,
} from '../experiences'

const locales = { fr: fr as Record<string, string>, en: en as Record<string, string> }

it('holds the eight experiences of the spec, in three families', () => {
  expect(STROBI_EXPERIENCES.map(experience => experience.id)).toEqual([...STROBI_EXPERIENCE_IDS])
  expect(new Set(STROBI_EXPERIENCE_IDS).size).toBe(8)
  expect(EXPERIENCE_FAMILIES.map(family => experiencesOfFamily(family).map(x => x.id))).toEqual([
    ['lectio-divina', 'pray-passage', 'encouragement'],
    ['compare-translations', 'debated-point'],
    ['prepare-sermon', 'lead-group', 'tell-children'],
  ])
  expect(HOME_EXPERIENCE_IDS).toEqual([
    'lectio-divina',
    'encouragement',
    'debated-point',
    'prepare-sermon',
  ])
  expect(FEATURED_EXPERIENCE_ID).toBe('lectio-divina')
  expect(isStrobiExperienceId('lectio-divina')).toBe(true)
  expect(isStrobiExperienceId('lectio')).toBe(false)
})

it('starts Lectio and prayer from a verse, the others from their answers', () => {
  for (const experience of STROBI_EXPERIENCES) {
    if (experience.chooser) expect(experience.replies).toEqual([])
    else expect(experience.replies).toHaveLength(3)
  }
  expect(STROBI_EXPERIENCES.filter(x => x.chooser).map(x => x.id)).toEqual([
    'lectio-divina',
    'pray-passage',
  ])
  // « Mon passage » is the reader's to write: it sends nothing.
  expect(
    STROBI_EXPERIENCES.flatMap(x =>
      x.replies.filter(reply => reply.kind === 'compose').map(() => x.id)
    )
  ).toEqual(['prepare-sermon', 'lead-group'])
  // A story for children names no passage: « Jonas, 4 ans » is not Jonah 4.
  expect(getStrobiExperience('tell-children').namesPassage).toBe(false)
  expect(getStrobiExperience('encouragement').namesPassage).toBe(false)
})

it('has every word in French and English', () => {
  for (const [language, strings] of Object.entries(locales)) {
    const keys = [
      'strobiExperiences.title',
      'strobiExperiences.seeAll',
      'strobiExperiences.featured',
      'strobiExperiences.chooser.verseOfDay',
      'strobiExperiences.chooser.other',
      'strobiExperiences.chooser.which',
      ...SUGGESTED_VERSE_KEYS,
      ...EXPERIENCE_FAMILIES.map(familyKey),
      ...STROBI_EXPERIENCES.flatMap(experience => [
        experienceKeys(experience.id).title,
        ...experienceKeys(experience.id).lines,
        ...experience.replies.map(reply => replyKey(experience.id, reply)),
      ]),
    ]
    for (const key of keys)
      expect([language, key, typeof strings[key]]).toEqual([language, key, 'string'])
  }
  expect(locales.fr['strobiExperiences.encouragement.reply2']).toBe('L’inquiétude')
  expect(locales.en['strobiExperiences.tell-children.title']).toBe('Tell it to children')
})
