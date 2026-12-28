/**
 * The reader's own journey, computed once for the whole app: the home, the pages of the journey,
 * the profile row and the celebration of a chapter read all ask for it with the same data, and get
 * the journey of the last call as long as none of that data changed.
 */
import type { CardCatalog } from '~features/entity-cards/cardCatalog'
import type { RootState } from '~redux/modules/reducer'
import type { RelationsObj } from '~redux/modules/user/studyRelations'
import { selectRelations } from '~redux/selectors/bible'

import { computeRealJourney, type Journey } from './journey'

type Inputs = {
  today: string
  journal: RootState['activity']['journal']
  highlights: RootState['user']['bible']['highlights']
  notes: RootState['user']['bible']['notes']
  studies: RootState['user']['bible']['studies']
  relations: RelationsObj
  cards: RootState['cards']['collected']
  /** The catalog that names the cards, with its language; without it the cards keep their id. */
  catalog?: CardCatalog
  language?: 'fr' | 'en'
}

/** The verse each note annotates, read in one pass over the relations, kept while they stay. */
const noteVerses = new WeakMap<RelationsObj, Map<string, string>>()

export const noteVersesOf = (relations: RelationsObj) => {
  const known = noteVerses.get(relations)
  if (known) return known
  const verses = new Map<string, string>()
  for (const relation of Object.values(relations)) {
    if (relation.type !== 'annotates') continue
    const note = relation.endpoints.find(endpoint => endpoint.type === 'note')
    const verse = relation.endpoints.find(endpoint => endpoint.type === 'verse')
    if (note?.type !== 'note' || verse?.type !== 'verse') continue
    // The first verse of the first relation, as `getRelationVerseKeysForEntity(…)[0]` gave it.
    if (!verses.has(note.noteId) && verse.verseKeys[0]) verses.set(note.noteId, verse.verseKeys[0])
  }
  noteVerses.set(relations, verses)
  return verses
}

/** A card is named as the album names it: its character, then its stage when it has one. */
const cardLabelsOf = (catalog: CardCatalog | undefined, language: 'fr' | 'en') => {
  const labels = new Map<string, string>()
  catalog?.cards.forEach(card => {
    const text = card.text[language]
    labels.set(card.id, card.stage ? `${text.name} · ${text.title}` : text.name)
  })
  return labels
}

let last: { inputs: Inputs; journey: Journey } | undefined

const sameInputs = (left: Inputs, right: Inputs) =>
  (Object.keys(left) as (keyof Inputs)[]).every(key => left[key] === right[key]) &&
  Object.keys(left).length === Object.keys(right).length

export const realJourney = (inputs: Inputs): Journey => {
  if (last && sameInputs(last.inputs, inputs)) return last.journey
  const verses = noteVersesOf(inputs.relations)
  const labels = inputs.catalog ? cardLabelsOf(inputs.catalog, inputs.language ?? 'fr') : undefined
  const journey = computeRealJourney(inputs.today, Object.values(inputs.journal), {
    highlights: inputs.highlights ?? {},
    notes: inputs.notes ?? {},
    noteVerse: id => verses.get(id),
    studies: inputs.studies ?? {},
    cards: inputs.cards ?? {},
    cardLabel: labels ? id => labels.get(id) : undefined,
  })
  last = { inputs, journey }
  return journey
}

/** The reader's own journey from the store's state, as the celebration of a chapter needs it. */
export const realJourneyOfState = (state: RootState, today: string) =>
  realJourney({
    today,
    journal: state.activity.journal,
    highlights: state.user.bible.highlights,
    notes: state.user.bible.notes,
    studies: state.user.bible.studies,
    relations: selectRelations(state),
    cards: state.cards.collected,
  })
