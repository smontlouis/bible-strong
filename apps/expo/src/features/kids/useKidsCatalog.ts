import { keepPreviousData, useQuery, type QueryClient } from '@tanstack/react-query'
import { localQueryOptions } from '~helpers/queryOptions'
import { getKidsLanguage, useKidsLanguage } from '~state/resourcesLanguage'
import { buildCatalog, type KidsStory } from './kidsCatalog'
import type { KidsDocument } from './kidsFormat'
import {
  loadKidsAudio,
  loadKidsCatalog,
  loadKidsMoods,
  loadKidsSpokenWords,
  loadKidsToldLanguages,
  loadKidsWords,
  prefetchPath,
} from './kidsLibrary'

// The copies of this device are read whatever the network, which the queries never wait for.
const options = { ...localQueryOptions, staleTime: Infinity, gcTime: Infinity, retry: 1 }

const catalogQuery = (language: string) => ({
  queryKey: ['kids', 'catalog', language],
  // Built once for every screen that reads it.
  queryFn: async () => {
    const { index, titles } = await loadKidsCatalog(language)
    return buildCatalog(index, titles)
  },
  ...options,
})

const wordsQuery = (language: string) => ({
  queryKey: ['kids', 'words', language],
  queryFn: () => loadKidsWords(language),
  ...options,
})

/** All the stories, in the reader's language. Another one takes the place of the last once it is here. */
export const useKidsCatalog = () => {
  const [language] = useKidsLanguage()
  return useQuery({ ...catalogQuery(language), placeholderData: keepPreviousData })
}

/** Has the section ready before the reader opens it, from the tile that leads to it. */
export const warmKids = async (client: QueryClient) => {
  try {
    await client.ensureQueryData(catalogQuery(getKidsLanguage()))
    prefetchPath()
  } catch {
    // The section says it itself when it opens.
  }
}

/** The words of every story come once, behind the path, so any of them opens at once. */
export const warmKidsWords = (client: QueryClient) =>
  client.prefetchQuery(wordsQuery(getKidsLanguage()))

/** The pages of a story, its question and the words that name someone. */
export function useKidsStoryText(story: KidsStory | undefined) {
  const { data: catalog } = useKidsCatalog()
  const [language] = useKidsLanguage()
  return useQuery({
    ...wordsQuery(language),
    placeholderData: keepPreviousData,
    enabled: !!story && !!catalog,
    select: words => {
      const text = story && words.stories[story.id]
      if (!text || !catalog) return undefined
      return {
        pages: text.p,
        question: text.q,
        names: text.x.flatMap(([slug, ...named]) => {
          const person = catalog.people.find(candidate => candidate.slug === slug)
          return person ? [{ person, words: named }] : []
        }),
      }
    },
  })
}

/** The voice of a story and what goes with it; nothing when it is not told in this language. */
export function useKidsVoice(story: KidsStory) {
  const [language] = useKidsLanguage()
  return useQuery({
    queryKey: ['kids', 'audio', language],
    queryFn: () => loadKidsAudio(language),
    ...options,
    select: audio => {
      const voice = audio?.stories[story.id]
      const score = audio?.scores[story.id]
      return audio && voice && score
        ? {
            voice,
            score,
            sounds: audio.sounds,
            words: audio.words,
            moods: audio.moods,
          }
        : null
    },
  }).data
}

/** The languages Strobi tells stories in. */
export const useKidsToldLanguages = () =>
  useQuery({
    queryKey: ['kids', 'told'],
    queryFn: () => loadKidsToldLanguages(getKidsLanguage()),
    ...options,
  }).data

/** What could not be read without a network is asked again once it is back. */
export const readAgain = (client: QueryClient) =>
  client.refetchQueries({ queryKey: ['kids'], predicate: ({ state }) => state.status === 'error' })

/** The voices say nothing when their index does not come: it is asked again without a word. */
export const readVoicesAgain = (client: QueryClient) =>
  client.refetchQueries({
    queryKey: ['kids'],
    predicate: ({ queryKey: [, what], state }) =>
      state.status === 'error' && (what === 'audio' || what === 'told'),
  })

/** When each word of a story is said, asked for once the story is being told. */
export function useKidsSpokenWords(story: KidsStory, document: KidsDocument | undefined) {
  const [language] = useKidsLanguage()
  return useQuery({
    queryKey: ['kids', 'spoken', language],
    queryFn: () => loadKidsSpokenWords(language, document!),
    ...options,
    enabled: !!document,
    select: ({ stories }) => stories[story.id],
  }).data
}

/** The moods a story is told in, page by page, with their names. */
export function useKidsMoods(story: KidsStory, document: KidsDocument | undefined) {
  const [language] = useKidsLanguage()
  return useQuery({
    queryKey: ['kids', 'moods', language],
    queryFn: () => loadKidsMoods(language, document!),
    ...options,
    enabled: !!document,
    select: ({ names, stories }) => ({ names, pages: stories[story.id] ?? [] }),
  }).data
}

/** A person's card: who they are, in a few sentences, and something to know. */
export const useKidsPerson = (slug: string) =>
  useQuery({
    ...wordsQuery(useKidsLanguage()[0]),
    select: words => {
      const person = words.people[slug]
      return person && { text: person.t, fact: person.q }
    },
  })
