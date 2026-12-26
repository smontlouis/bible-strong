import { useQuery } from '@tanstack/react-query'
import { getAppResourceLanguage } from '~i18n'
import {
  buildCatalog,
  type KidsStory,
  type KidsStoryText,
  type Localized,
  type RawCatalog,
} from './kidsCatalog'
import { isKidsEnabled, kidsMedia } from './kidsConfig'
import { setPreviews, type KidsPreviews } from './kidsPreviews'

const read = async <T>(path: string): Promise<T> => {
  const response = await fetch(kidsMedia(path))
  if (!response.ok) throw new Error(`kids media ${path}: ${response.status}`)
  return response.json() as Promise<T>
}

const languageIndex = () => (getAppResourceLanguage() === 'fr' ? 0 : 1)

/** All the stories, in the reader's language: French, or English for everyone else. */
export function useKidsCatalog() {
  const language = languageIndex()
  return useQuery({
    queryKey: ['kids', 'catalog'],
    queryFn: async () => {
      const [raw, previews] = await Promise.all([
        read<RawCatalog>('catalogue.json'),
        // Without them the pictures still come, on a plain ground.
        read<KidsPreviews>('previews.json').catch(() => undefined),
      ])
      setPreviews(previews)
      return raw
    },
    staleTime: Infinity,
    gcTime: Infinity,
    enabled: isKidsEnabled,
    select: raw => cachedCatalog(raw, language),
  })
}

// `select` runs again in every screen that reads the catalogue: one object for all of them.
let built: { raw: RawCatalog; catalog: ReturnType<typeof buildCatalog> } | undefined
function cachedCatalog(raw: RawCatalog, language: 0 | 1) {
  if (built?.raw !== raw || built.catalog.language !== language)
    built = { raw, catalog: buildCatalog(raw, language) }
  return built.catalog
}

/** The pages of a story, its question and the words that name someone. */
export function useKidsStoryText(story: KidsStory | undefined) {
  const { data: catalog } = useKidsCatalog()
  const key = story?.series.key
  return useQuery({
    queryKey: ['kids', 'series', key],
    queryFn: () => read<Record<string, KidsStoryText>>(`stories/${key}.json`),
    staleTime: Infinity,
    enabled: !!story && !!catalog,
    select: texts => {
      if (!story || !catalog) return undefined
      const text = texts[story.episode]
      const { language } = catalog
      return {
        pages: text.p.map(page => page[language]),
        question: text.q[language],
        names: text.x.map(([index, ...words]) => ({
          person: catalog.people[index],
          words: words[language],
        })),
      }
    },
  })
}

/** `u` is the same person in the app's own Bible dictionary. */
type RawPerson = { t: [string[], string[]]; q: Localized | null; u?: string | null }

/** A person's card: who they are, in a few sentences, and something to know. */
export function useKidsPerson(slug: string) {
  const language = languageIndex()
  return useQuery({
    queryKey: ['kids', 'people'],
    queryFn: () => read<Record<string, RawPerson>>('people.json'),
    staleTime: Infinity,
    enabled: isKidsEnabled,
    select: people => {
      const person = people[slug]
      return person && { text: person.t[language], fact: person.q?.[language], entity: person.u }
    },
  })
}
