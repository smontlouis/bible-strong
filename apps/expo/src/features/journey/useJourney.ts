/**
 * « Mon parcours »: the reader's own journal (ADR-0128) once the screen is open to them
 * (`journeyOpening.ts`), and in development builds the prototype's fake journals, one per
 * scenario, the chapters opened today added as the reading detection would add them.
 */
import { useAtom, useAtomValue } from 'jotai/react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'

import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'
import { useCardCatalog } from '~features/lexique/entityCardManifest'
import type { RootState } from '~redux/modules/reducer'
import { getRelationVerseKeysForEntity, selectRelations } from '~redux/selectors/bible'

import { chapterKey } from './activity'
import {
  celebrationFor,
  computeJourney,
  computeRealJourney,
  type JourneyCelebration,
  type JourneySource,
} from './journey'
import { journeyOpeningSettledAtom, useJourneyOpen } from './journeyOpening'
import { applyJourneyCases, casesCollectedCards, type JourneyCases } from './prototypeCases'
import { journeyCelebrationsAtom } from './realCelebrations'
import { journeyDate } from './streak'

export type { JourneyCelebration }

type PrototypeState = {
  enabled: boolean
  scenario: JourneySource
  /** The day `readToday` belongs to. */
  day: string
  /** Chapters opened today, in order. */
  readToday: string[]
  /** The celebration each chapter of today earned, shown at its foot. */
  celebrations: Record<string, JourneyCelebration>
  /** The test case of each part, over the journal shown (`prototypeCases.ts`). */
  cases?: JourneyCases
}

const INITIAL: PrototypeState = {
  enabled: true,
  scenario: 'real',
  day: '',
  readToday: [],
  celebrations: {},
}

export const journeyPrototypeAtom = atomWithAsyncStorage<PrototypeState>(
  'journeyPrototype',
  INITIAL
)

const todayOf = (state: PrototypeState, today: string) =>
  state.day === today ? state : { ...state, day: today, readToday: [], celebrations: {} }

/** Whether « Mon parcours » shows: open to this reader, or the prototype of a development build. */
export const useJourneyPrototypeEnabled = () => {
  const state = useAtomValue(journeyPrototypeAtom)
  const open = useJourneyOpen()
  return open || (__DEV__ && state.enabled)
}

/**
 * Whether the pages of « Mon parcours » open: `open`, `closed` once Remote Config has answered,
 * or `pending` until then, so a link followed at start-up waits instead of leading home.
 */
export const useJourneyRouteAccess = (): 'open' | 'closed' | 'pending' => {
  const enabled = useJourneyPrototypeEnabled()
  const settled = useAtomValue(journeyOpeningSettledAtom)
  if (enabled) return 'open'
  return settled ? 'closed' : 'pending'
}

/** The source a screen reads: the reader's own journal, unless a prototype scenario is chosen. */
const useSource = (): JourneySource => {
  const state = useAtomValue(journeyPrototypeAtom)
  return __DEV__ ? state.scenario : 'real'
}

/** Whether the journey shows the reader's own data, not a scenario of the prototype. */
export const useJourneyReadsRealData = () => useSource() === 'real'

/**
 * The reader's own journey, computed again only when the journal or their data change. The levels
 * it reaches are kept in the journal by `JourneyStepWatcher`.
 */
const useRealJourney = (enabled: boolean) => {
  const today = journeyDate()
  const journal = useSelector((state: RootState) => state.activity.journal)
  const highlights = useSelector((state: RootState) => state.user.bible.highlights)
  const notes = useSelector((state: RootState) => state.user.bible.notes)
  const studies = useSelector((state: RootState) => state.user.bible.studies)
  const relations = useSelector(selectRelations)
  const cards = useSelector((state: RootState) => state.cards.collected)
  const catalog = useCardCatalog()
  const { i18n } = useTranslation()
  const language = i18n.language.startsWith('fr') ? 'fr' : 'en'
  // A card is named as the album names it: its character, then its stage when it has one.
  const cardLabels = useMemo(() => {
    const labels = new Map<string, string>()
    catalog?.cards.forEach(card => {
      const text = card.text[language]
      labels.set(card.id, card.stage ? `${text.name} · ${text.title}` : text.name)
    })
    return labels
  }, [catalog, language])
  return useMemo(
    () =>
      enabled
        ? computeRealJourney(today, Object.values(journal), {
            highlights: highlights ?? {},
            notes: notes ?? {},
            noteVerse: id => getRelationVerseKeysForEntity(relations, 'note', id, 'annotates')[0],
            studies: studies ?? {},
            cards: cards ?? {},
            cardLabel: id => cardLabels.get(id),
          })
        : undefined,
    [enabled, today, journal, highlights, notes, studies, relations, cards, cardLabels]
  )
}

/**
 * What the reader needs of the journey: whether it runs, the celebrations of today's chapters,
 * and the way to count a chapter read. The journey itself is computed only when a chapter counts.
 */
export const useJourneyReading = () => {
  const [stored, setState] = useAtom(journeyPrototypeAtom)
  const open = useJourneyOpen()
  const source = useSource()
  const realCelebrations = useAtomValue(journeyCelebrationsAtom)
  if (source === 'real') {
    // The journal records a chapter once it is read (ADR-0128); what it changed is said here.
    const today = journeyDate()
    return {
      enabled: open || (__DEV__ && stored.enabled),
      celebrations: realCelebrations.day === today ? realCelebrations.byChapter : {},
      readChapter: (_book: number, _chapter: number) => {},
    }
  }
  const enabled = __DEV__ && stored.enabled
  const today = journeyDate()
  const state = todayOf(stored, today)

  /** Counts a chapter as read today, once, and keeps what it earned for its foot. */
  const readChapter = (book: number, chapter: number) => {
    const key = chapterKey(book, chapter)
    if (!enabled || state.readToday.includes(key)) return
    if (state.scenario === 'real') return
    const before = computeJourney(state.scenario, today, state.readToday)
    const after = computeJourney(state.scenario, today, [...state.readToday, key])
    const celebration = celebrationFor(before, after)
    setState({
      ...state,
      readToday: [...state.readToday, key],
      celebrations: celebration
        ? { ...state.celebrations, [key]: celebration }
        : state.celebrations,
    })
  }

  return { enabled, celebrations: state.celebrations, readChapter }
}

export const useJourney = () => {
  const [stored, setState] = useAtom(journeyPrototypeAtom)
  const today = journeyDate()
  const state = todayOf(stored, today)
  const source = useSource()
  const open = useJourneyOpen()
  const real = useRealJourney(source === 'real')
  // Computed again only when the scenario, the day or today's chapters change, not on every render.
  const readKey = state.readToday.join(',')
  const fake = useMemo(
    () =>
      source === 'real'
        ? undefined
        : computeJourney(source, today, readKey ? readKey.split(',') : []),
    [source, today, readKey]
  )

  const cases = __DEV__ ? state.cases : undefined
  const base = (real ?? fake)!
  const journey = useMemo(
    () => (cases && Object.keys(cases).length ? applyJourneyCases(base, cases) : base),
    [base, cases]
  )

  return {
    enabled: open || (__DEV__ && state.enabled),
    journey,
    cases: cases ?? {},
    setScenario: (scenario: JourneySource) =>
      setState({ ...state, scenario, readToday: [], celebrations: {} }),
    /** Sets the case of one part, or gives it back to the journal with `undefined`. */
    setCase: <Part extends keyof JourneyCases>(part: Part, value: JourneyCases[Part]) =>
      setState({ ...state, cases: { ...state.cases, [part]: value } }),
    resetCases: () => setState({ ...state, cases: {} }),
    setEnabled: (enabled: boolean) => setState({ ...state, enabled }),
  }
}

/** The cards the journey shows as collected: the reader's, unless a case of Cartes is chosen. */
export const useJourneyCollectedCards = () => {
  const stored = useAtomValue(journeyPrototypeAtom)
  const collected = useSelector((state: RootState) => state.cards.collected)
  const catalog = useCardCatalog()
  const cards = __DEV__ ? stored.cases?.cards : undefined
  return cards && catalog ? casesCollectedCards(cards, catalog) : collected
}

/** The switch of the prototype, in the Dev section of « Plus ». */
export const useJourneyPrototypeSwitch = () => {
  const [stored, setState] = useAtom(journeyPrototypeAtom)
  return [stored.enabled, (enabled: boolean) => setState({ ...stored, enabled })] as const
}
