import { useQuery, type QueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getLanguage } from '~i18n'
import { localQueryOptions } from '~helpers/queryOptions'
import { buildCatalog, type KidsStory } from './kidsCatalog'
import { isKidsEnabled } from './kidsConfig'
import { loadKidsCatalog, loadKidsWords, prefetchPath } from './kidsLibrary'

/** The app's language, followed when the reader changes it. */
const useLanguage = () => {
  useTranslation()
  return getLanguage()
}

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

/** All the stories, in the reader's language. */
export const useKidsCatalog = () =>
  useQuery({ ...catalogQuery(useLanguage()), enabled: isKidsEnabled })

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

/** A person's card: who they are, in a few sentences, and something to know. */
export const useKidsPerson = (slug: string) =>
  useQuery({
    ...wordsQuery(useLanguage()),
    enabled: isKidsEnabled,
    select: words => {
      const person = words.people[slug]
      return person && { text: person.t, fact: person.q }
    },
  })
