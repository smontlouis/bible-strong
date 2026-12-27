import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { buildAtlasEntityPath } from '../atlas/atlasRoutes'
import { buildBiblePath } from '../bible/bibleRoutes'
import { truncateText } from '../resources/editorialHtml'
import type { BibleReference } from '../resources/editorialLinks'
import { keptLikeAPage } from '../resources/keptLikeAPage'
import type { ResourceLanguage } from '../resources/publicSite'
import { kidsKeyOf, kidsSlug, type KidsAddressKind } from './kidsAddresses'
import {
  buildKidsCatalog,
  isKidsPersonIndexed,
  KIDS_MEDIA_BASE_URL,
  parseKidsFile,
  searchKidsCatalog,
  type KidsCatalog,
  type KidsIndex,
  type KidsPerson,
  type KidsPointer,
  type KidsSeries,
  type KidsStory,
  type KidsTitles,
  type KidsWords,
} from './kidsCatalog'
import {
  isKidsLanguage,
  KIDS_BIBLE_VERSIONS,
  KIDS_LANGUAGES,
  type KidsLanguage,
} from './kidsLanguages'
import { kidsReferenceChapters, parseKidsReference } from './kidsReference'
import {
  buildKidsListPath,
  buildKidsPath,
  buildKidsStoryPath,
  buildWebAppKidsUrl,
  KIDS_AGES,
  readKidsAge,
  type KidsAge,
} from './kidsRoutes'
import { gentleKidsPage, splitKidsPage, type KidsPagePart } from './kidsText'
import { fillKids, KIDS_MESSAGES } from './messages'

const CACHE_TTL_MS = 60 * 60 * 1000
const READ_TIMEOUT_MS = 8_000
const DESCRIPTION_LENGTH = 155
const SEARCH_STORIES = 24
const SEARCH_PEOPLE = 8
const HOME_PEOPLE = 18

/** The stories parents ask for by name, offered first. */
const BEST_KNOWN = [
  'commencements-6',
  'david-jeune-berger-3',
  'jonas-1',
  'daniel-6',
  'moise-sortie-egypte-10',
  'noel-6',
  'joseph-1',
  'paraboles-11',
  'commencements-2',
  'josue-5',
  'rencontres-10',
  'vivant-1',
]

// ---------- What the pages are made of ----------

export type KidsStoryCard = {
  id: string
  path: string
  title: string
  reference: string
  age: number
  minutes: number
  picture: string
}

export type KidsPersonCard = {
  key: string
  path: string
  name: string
  subtitle: string
  picture: string
}

export type KidsSeriesCard = {
  path: string
  title: string
  storyCount: number
  picture: string
}

/** The same page in each language, for the menu and the head. */
export type KidsLanguagePaths = Record<KidsLanguage, string>

type KidsPageBasis = { language: KidsLanguage; languagePaths: KidsLanguagePaths }

export type KidsHomePageData = KidsPageBasis & {
  storyCount: number
  bestKnown: KidsStoryCard[]
  ages: { age: KidsAge; path: string; storyCount: number }[]
  periods: { title: string; subtitle: string; series: KidsSeriesCard[] }[]
  people: KidsPersonCard[]
  sharePictures: { src: string; caption: string }[]
}

export type KidsSeriesPageData = KidsPageBasis & {
  title: string
  period: string
  path: string
  minutes: number
  stories: KidsStoryCard[]
  people: KidsPersonCard[]
  sharePicture: string
  previous?: KidsSeriesCard
  next?: KidsSeriesCard
}

export type KidsAgePageData = KidsPageBasis & {
  age: KidsAge
  path: string
  storyCount: number
  series: { title: string; path: string; stories: KidsStoryCard[] }[]
  otherAges: { age: KidsAge; path: string }[]
}

export type KidsStoryPageData = KidsPageBasis &
  KidsStoryCard & {
    referencePath?: string
    /** What a parent is told before a hard story. */
    warning?: string
    pages: { picture: string; parts: KidsPagePart[] }[]
    question: string
    people: KidsPersonCard[]
    series: { title: string; path: string; position: number; storyCount: number }
    description: string
    sharePicture: string
    appUrl: string
    previous?: KidsStoryCard
    next?: KidsStoryCard
  }

export type KidsPersonPageData = KidsPageBasis &
  KidsPersonCard & {
    paragraphs: string[]
    /** Someone else is called the same. */
    namesake?: true
    /** Something surprising about them. */
    curiosity?: string
    stories: KidsStoryCard[]
    sharePicture?: string
    /** The page of the atlas, which exists in French and English. */
    atlasPath?: string
  }

export type KidsSearchResults = { stories: KidsStoryCard[]; people: KidsPersonCard[] }

// ---------- Reads, kept by a server instance ----------

const mediaBaseUrl = () =>
  (process.env.KIDS_MEDIA_BASE_URL ?? KIDS_MEDIA_BASE_URL).replace(/\/+$/u, '')

const readFile = async <T>(path: string): Promise<T> => {
  const response = await fetch(`${mediaBaseUrl()}/${path}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(READ_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`KIDS_FILE_UNAVAILABLE: ${response.status} ${path}`)
  const file = parseKidsFile<T>(await response.json())
  if (!file) throw new Error(`KIDS_FILE_UNREADABLE: ${path}`)
  return file
}

/**
 * Files named by their hash, the last read of each kind. What was read is kept, never the read
 * itself: a Worker lets no request wait for what another one asked of the network.
 */
const kept = new Map<string, { path: string; file: unknown }>()
const readKept = async <T>(kind: string, path: string): Promise<T> => {
  const known = kept.get(kind)
  if (known?.path === path) return known.file as T
  const file = await readFile<T>(path)
  kept.set(kind, { path, file })
  return file
}

let pointer: { at: number; value: KidsPointer } | undefined

const readPointer = async (): Promise<KidsPointer> => {
  if (pointer && Date.now() - pointer.at < CACHE_TTL_MS) return pointer.value
  const value = await readFile<KidsPointer>('catalog.json')
  pointer = { at: Date.now(), value }
  return value
}

const textsOf = ({ texts }: KidsPointer, language: KidsLanguage) => {
  const documents = texts[language]
  if (!documents) throw new Error(`KIDS_LANGUAGE_UNPUBLISHED: ${language}`)
  return documents
}

type KidsBasis = { catalog: KidsCatalog; files: KidsIndex['files']; titles: string }

const catalogs = new Map<KidsLanguage, KidsBasis & { index: string }>()

/** The catalogue of a language, built once per pair of files. */
const readKidsBasis = async (language: KidsLanguage): Promise<KidsBasis> => {
  const published = await readPointer()
  const { titles } = textsOf(published, language)
  const built = catalogs.get(language)
  if (built?.titles === titles.hash && built.index === published.index.hash) return built
  const [index, words] = await Promise.all([
    readKept<KidsIndex>('index', `index/${published.index.hash}.json`),
    readKept<KidsTitles>(`titles/${language}`, `titles/${language}/${titles.hash}.json`),
  ])
  const basis = {
    catalog: buildKidsCatalog(index, words),
    files: index.files,
    titles: titles.hash,
    index: published.index.hash,
  }
  catalogs.set(language, basis)
  return basis
}

const readKidsWords = async (language: KidsLanguage): Promise<KidsWords> => {
  const { stories } = textsOf(await readPointer(), language)
  // One language at a time: the words of the seven would weigh on a server instance.
  return readKept<KidsWords>('stories', `stories/${language}/${stories.hash}.json`)
}

// ---------- Shaping ----------

const pictureUrl = (files: KidsIndex['files'], name: string): string =>
  `${mediaBaseUrl()}/files/${name}.${files[name]?.[0] ?? ''}.avif`

const coverPage = (story: KidsStory) => `p/${story.id}-${story.cover}`

/** The cover as a JPEG, for the share images: their renderer reads no AVIF. */
const sharePictureUrl = (files: KidsIndex['files'], story: KidsStory): string =>
  `${mediaBaseUrl()}/share/${story.id}.${files[coverPage(story)]?.[0] ?? ''}.jpg`

const storyPath = (language: KidsLanguage, story: KidsStory) =>
  buildKidsStoryPath(language, kidsSlug(language, 'stories', story.id))

const storyCard = (
  { files }: KidsBasis,
  language: KidsLanguage,
  story: KidsStory
): KidsStoryCard => ({
  id: story.id,
  path: storyPath(language, story),
  title: story.title,
  reference: story.reference,
  age: story.age,
  minutes: story.minutes,
  picture: pictureUrl(files, `t/${story.id}`),
})

const personCard = (
  { files }: KidsBasis,
  language: KidsLanguage,
  person: KidsPerson
): KidsPersonCard => ({
  key: person.key,
  path: buildKidsListPath(language, 'people', kidsSlug(language, 'people', person.key)),
  name: person.name,
  subtitle: person.subtitle,
  picture: pictureUrl(files, `v/${person.key}`),
})

const seriesCard = (
  { files }: KidsBasis,
  language: KidsLanguage,
  series: KidsSeries
): KidsSeriesCard => ({
  path: buildKidsListPath(language, 'series', kidsSlug(language, 'series', series.key)),
  title: series.title,
  storyCount: series.stories.length,
  picture: pictureUrl(files, `t/${series.stories[0]!.id}`),
})

const languagePaths = (pathFor: (language: KidsLanguage) => string): KidsLanguagePaths =>
  Object.fromEntries(
    KIDS_LANGUAGES.map(language => [language, pathFor(language)])
  ) as KidsLanguagePaths

/** The people met in some stories, those met most often first. */
const peopleOf = (stories: readonly KidsStory[]): KidsPerson[] => {
  const met = new Map<KidsPerson, number>()
  for (const person of stories.flatMap(({ people }) => people)) {
    met.set(person, (met.get(person) ?? 0) + 1)
  }
  return [...met].sort((left, right) => right[1] - left[1]).map(([person]) => person)
}

const bibleReferencePath = (
  language: KidsLanguage,
  { book, chapter, verse, endVerse }: BibleReference
): string =>
  buildBiblePath({
    versionId: KIDS_BIBLE_VERSIONS[language],
    book,
    chapter,
    passage: verse === undefined ? undefined : { startVerse: verse, endVerse },
  })

const requireLanguage = (value: string): KidsLanguage => {
  if (!isKidsLanguage(value)) throw notFound()
  return value
}

// ---------- Pages ----------

export const loadKidsHomePage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { language: string }) => data)
  .handler(async ({ data }): Promise<KidsHomePageData> => {
    const language = requireLanguage(data.language)
    const basis = await readKidsBasis(language)
    const { catalog, files } = basis
    const bestKnown = BEST_KNOWN.flatMap(id => catalog.storyById.get(id) ?? [])
    return {
      language,
      languagePaths: languagePaths(buildKidsPath),
      storyCount: catalog.stories.length,
      bestKnown: bestKnown.map(story => storyCard(basis, language, story)),
      ages: KIDS_AGES.map(age => ({
        age,
        path: buildKidsListPath(language, 'ages', age),
        storyCount: catalog.stories.filter(story => story.age === age).length,
      })),
      periods: catalog.periods.map(({ title, subtitle, series }) => ({
        title,
        subtitle,
        series: series.map(item => seriesCard(basis, language, item)),
      })),
      people: catalog.people
        .slice(0, HOME_PEOPLE)
        .map(person => personCard(basis, language, person)),
      sharePictures: bestKnown
        .slice(0, 6)
        .map(story => ({ src: sharePictureUrl(files, story), caption: story.title })),
    }
  })

export const loadKidsSeriesPage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { language: string; slug: string }) => data)
  .handler(async ({ data }): Promise<KidsSeriesPageData> => {
    const language = requireLanguage(data.language)
    const basis = await readKidsBasis(language)
    const { series: all } = basis.catalog
    const key = kidsKeyOf(language, 'series', data.slug)
    const at = all.findIndex(series => series.key === key)
    const series = all[at]
    if (!series) throw notFound()
    const card = seriesCard(basis, language, series)
    return {
      language,
      languagePaths: languagePaths(other =>
        buildKidsListPath(other, 'series', kidsSlug(other, 'series', key))
      ),
      title: series.title,
      period: series.period,
      path: card.path,
      minutes: series.stories.reduce((total, { minutes }) => total + minutes, 0),
      stories: series.stories.map(story => storyCard(basis, language, story)),
      people: peopleOf(series.stories)
        .slice(0, HOME_PEOPLE)
        .map(person => personCard(basis, language, person)),
      sharePicture: sharePictureUrl(basis.files, series.stories[0]!),
      ...(all[at - 1] ? { previous: seriesCard(basis, language, all[at - 1]!) } : {}),
      ...(all[at + 1] ? { next: seriesCard(basis, language, all[at + 1]!) } : {}),
    }
  })

export const loadKidsAgePage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { language: string; slug: string }) => data)
  .handler(async ({ data }): Promise<KidsAgePageData> => {
    const language = requireLanguage(data.language)
    const age = readKidsAge(data.slug)
    if (!age) throw notFound()
    const basis = await readKidsBasis(language)
    const series = basis.catalog.series.flatMap(item => {
      const stories = item.stories.filter(story => story.age === age)
      return stories.length
        ? [
            {
              title: item.title,
              path: seriesCard(basis, language, item).path,
              stories: stories.map(story => storyCard(basis, language, story)),
            },
          ]
        : []
    })
    return {
      language,
      languagePaths: languagePaths(other => buildKidsListPath(other, 'ages', age)),
      age,
      path: buildKidsListPath(language, 'ages', age),
      storyCount: series.reduce((total, { stories }) => total + stories.length, 0),
      series,
      otherAges: KIDS_AGES.filter(other => other !== age).map(other => ({
        age: other,
        path: buildKidsListPath(language, 'ages', other),
      })),
    }
  })

export const loadKidsStoryPage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { language: string; slug: string }) => data)
  .handler(async ({ data }): Promise<KidsStoryPageData> => {
    const language = requireLanguage(data.language)
    const id = kidsKeyOf(language, 'stories', data.slug)
    const basis = await readKidsBasis(language)
    const { catalog, files } = basis
    const story = catalog.storyById.get(id)
    if (!story) throw notFound()
    // The books are found by their English names, whatever the language of the page.
    const [words, english] = await Promise.all([readKidsWords(language), readKidsBasis('en')])
    const told = words.stories[id]
    if (!told) throw new Error(`KIDS_STORY_WITHOUT_WORDS: ${id}`)
    const reference = parseKidsReference(english.catalog.storyById.get(id)?.reference ?? '')
    const previous = catalog.stories[story.index - 1]
    const next = catalog.stories[story.index + 1]
    return {
      ...storyCard(basis, language, story),
      language,
      languagePaths: languagePaths(other => storyPath(other, story)),
      ...(reference ? { referencePath: bibleReferencePath(language, reference) } : {}),
      ...(story.warning ? { warning: story.warning } : {}),
      pages: told.p.map((page, at) => ({
        picture: pictureUrl(files, `p/${id}-${at + 1}`),
        parts: splitKidsPage(page, told.x),
      })),
      question: told.q,
      people: story.people.map(person => personCard(basis, language, person)),
      series: {
        title: story.series.title,
        path: seriesCard(basis, language, story.series).path,
        position: story.series.stories.indexOf(story) + 1,
        storyCount: story.series.stories.length,
      },
      description: truncateText(
        `${fillKids(KIDS_MESSAGES[language].storyDescription, {
          title: story.title,
          age: story.age,
          minutes: story.minutes,
        })} ${gentleKidsPage(told.p[0] ?? '')}`,
        DESCRIPTION_LENGTH
      ),
      sharePicture: sharePictureUrl(files, story),
      appUrl: buildWebAppKidsUrl(id),
      ...(previous ? { previous: storyCard(basis, language, previous) } : {}),
      ...(next ? { next: storyCard(basis, language, next) } : {}),
    }
  })

export const loadKidsPersonPage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { language: string; slug: string }) => data)
  .handler(async ({ data }): Promise<KidsPersonPageData> => {
    const language = requireLanguage(data.language)
    const key = kidsKeyOf(language, 'people', data.slug)
    const basis = await readKidsBasis(language)
    const person = basis.catalog.people.find(candidate => candidate.key === key)
    if (!person) throw notFound()
    const words = (await readKidsWords(language)).people[key]
    const namesake = basis.catalog.people.some(
      other => other !== person && other.name === person.name
    )
    // The first story that names them shows them; the first they are met in may not.
    const shown =
      person.stories.find(({ title }) => title.includes(person.name)) ?? person.stories[0]
    return {
      ...personCard(basis, language, person),
      language,
      languagePaths: languagePaths(other =>
        buildKidsListPath(other, 'people', kidsSlug(other, 'people', key))
      ),
      paragraphs: words?.t ?? [],
      ...(words?.q ? { curiosity: words.q } : {}),
      stories: person.stories.map(story => storyCard(basis, language, story)),
      ...(namesake ? { namesake } : {}),
      ...(shown ? { sharePicture: sharePictureUrl(basis.files, shown) } : {}),
      ...(person.entity && (language === 'fr' || language === 'en')
        ? { atlasPath: buildAtlasEntityPath(language, person.entity) }
        : {}),
    }
  })

export const searchKids = createServerFn({ method: 'GET' })
  .validator((data: { language: string; query: string }) => data)
  .handler(async ({ data }): Promise<KidsSearchResults> => {
    if (!isKidsLanguage(data.language)) return { stories: [], people: [] }
    const { language } = data
    const basis = await readKidsBasis(language)
    const { stories, people } = searchKidsCatalog(basis.catalog, data.query.slice(0, 60))
    return {
      stories: stories.slice(0, SEARCH_STORIES).map(story => storyCard(basis, language, story)),
      people: people.slice(0, SEARCH_PEOPLE).map(person => personCard(basis, language, person)),
    }
  })

// ---------- What the other pages of the site ask ----------

/** A page of another section waits this long at most for its link to the stories. */
const LINK_TIMEOUT_MS = 2_500

const soonEnough = <T>(read: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('KIDS_LINK_TOO_LATE')), LINK_TIMEOUT_MS)
  })
  return Promise.race([read, late]).finally(() => clearTimeout(timer))
}

let chapters: { index: string; stories: Map<string, string[]> } | undefined

/** The stories told from a chapter of the Bible, for its page. */
export const readKidsStoriesOfChapter = async (
  language: ResourceLanguage,
  { book, chapter }: { book: number; chapter: number }
): Promise<KidsStoryCard[]> => {
  const [basis, english] = await soonEnough(
    Promise.all([readKidsBasis(language), readKidsBasis('en')])
  )
  if (chapters?.index !== english.titles) {
    const stories = new Map<string, string[]>()
    for (const story of english.catalog.stories) {
      const covered = kidsReferenceChapters(story.reference)
      for (const at of covered?.chapters ?? []) {
        const key = `${covered!.book}-${at}`
        stories.set(key, [...(stories.get(key) ?? []), story.id])
      }
    }
    chapters = { index: english.titles, stories }
  }
  return (chapters.stories.get(`${book}-${chapter}`) ?? []).flatMap(id => {
    const story = basis.catalog.storyById.get(id)
    return story ? [storyCard(basis, language, story)] : []
  })
}

/** The children's page of a person of the atlas, when they are met in a story. */
export const readKidsPersonOfEntity = async (
  language: ResourceLanguage,
  uniqueName: string
): Promise<(KidsPersonCard & { storyCount: number }) | undefined> => {
  const basis = await soonEnough(readKidsBasis(language))
  const person = basis.catalog.people.find(({ entity }) => entity === uniqueName)
  return person?.stories.length
    ? { ...personCard(basis, language, person), storyCount: person.stories.length }
    : undefined
}

/** Every page of the section that has an address in the file, for the sitemaps. */
export const listKidsPages = async (): Promise<{ kind: KidsAddressKind; key: string }[]> => {
  const { catalog } = await readKidsBasis('en')
  return [
    ...catalog.series.map(({ key }) => ({ kind: 'series' as const, key })),
    ...catalog.stories.map(({ id }) => ({ kind: 'stories' as const, key: id })),
    ...catalog.people
      .filter(isKidsPersonIndexed)
      .map(({ key }) => ({ kind: 'people' as const, key })),
  ]
}
