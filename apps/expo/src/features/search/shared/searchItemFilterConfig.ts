import type { SearchItemType } from '~state/searchFilters'
import { getUniverseColor } from '~themes/universeColors'

/** How each source of the search is named and coloured. */
export const searchItemFilterConfig: Record<
  SearchItemType,
  {
    labelKey: string
    color: string
  }
> = {
  commentary: { labelKey: 'tabs.commentary', color: getUniverseColor('commentary') },
  plan: { labelKey: 'Plans', color: getUniverseColor('plan') },
  timeline: { labelKey: 'tabs.timeline', color: getUniverseColor('timeline') },
  person: { labelKey: 'bible.chapterEntities.people', color: getUniverseColor('person') },
  place: { labelKey: 'bible.chapterEntities.places', color: getUniverseColor('place') },
  video: { labelKey: 'passageMediaLibrary.title', color: getUniverseColor('video') },
  passages: { labelKey: 'Passages', color: getUniverseColor('passages') },
  meaning: { labelKey: 'Par le sens', color: getUniverseColor('meaning') },
  notes: { labelKey: 'Notes', color: getUniverseColor('notes') },
  links: { labelKey: 'Liens', color: getUniverseColor('links') },
  studies: { labelKey: 'Études', color: getUniverseColor('studies') },
  strong: { labelKey: 'Strong', color: getUniverseColor('strong') },
  dictionary: { labelKey: 'Dictionnaire', color: getUniverseColor('dictionary') },
  nave: { labelKey: 'Nave', color: getUniverseColor('nave') },
}
