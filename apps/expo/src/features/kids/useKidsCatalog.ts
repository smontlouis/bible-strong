import { useQuery, type QueryClient } from '@tanstack/react-query'
import { getLanguage } from '~i18n'
import { localQueryOptions } from '~helpers/queryOptions'
import useLanguage from '~helpers/useLanguage'
import { buildCatalog, type KidsStory } from './kidsCatalog'
import { kidsMedia } from './kidsConfig'
import { soundKey, type KidsDocument } from './kidsFormat'
import {
  loadKidsAudio,
  loadKidsCatalog,
  loadKidsSpokenWords,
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

const audioQuery = (language: string) => ({
  queryKey: ['kids', 'audio', language],
  queryFn: () => loadKidsAudio(language),
  ...options,
})

/** All the stories, in the reader's language. */
export const useKidsCatalog = () => useQuery(catalogQuery(useLanguage()))

/** Has the section ready before the reader opens it, from the tile that leads to it. */
export const warmKids = async (client: QueryClient) => {
  try {
    await client.ensureQueryData(catalogQuery(getLanguage()))
    prefetchPath()
  } catch {
    // The section says it itself when it opens.
  }
}

/** The words of every story come once, behind the path, so any of them opens at once. */
export const warmKidsWords = (client: QueryClient) =>
  client.prefetchQuery(wordsQuery(getLanguage()))

/** The pages of a story, its question and the words that name someone. */
export function useKidsStoryText(story: KidsStory | undefined) {
  const { data: catalog } = useKidsCatalog()
  return useQuery({
    ...wordsQuery(useLanguage()),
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
  const language = useLanguage()
  return useQuery({
    ...audioQuery(language),
    select: audio => {
      const voice = audio?.stories[story.id]
      const score = audio?.scores[story.id]
      return audio && voice && score
        ? {
            uri: kidsMedia(soundKey(`l/${language}/${story.id}`, voice.file)),
            voice,
            score,
            sounds: audio.sounds,
            words: audio.words,
          }
        : null
    },
  }).data
}

/** Whether Strobi tells stories in the reader's language. */
export const useKidsTold = () =>
  useQuery({ ...audioQuery(useLanguage()), select: audio => !!audio }).data ?? false

/** When each word of a story is said, asked for once the story is being told. */
export function useKidsSpokenWords(story: KidsStory, document: KidsDocument | undefined) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['kids', 'spoken', language],
    queryFn: () => loadKidsSpokenWords(language, document!),
    ...options,
    enabled: !!document,
    select: ({ stories }) => stories[story.id],
  }).data
}

/** A person's card: who they are, in a few sentences, and something to know. */
export const useKidsPerson = (slug: string) =>
  useQuery({
    ...wordsQuery(useLanguage()),
    select: words => {
      const person = words.people[slug]
      return person && { text: person.t, fact: person.q }
    },
  })
