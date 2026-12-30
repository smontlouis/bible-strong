import {
  formatShare,
  parseConfessions,
  positionOf,
  proximity,
  rankPositions,
  readCatalogHash,
  traditionProfile,
  type ConfessionsContent,
  type Doctrine,
  type Tradition,
  type TraditionAbout,
  type TraditionPosition,
} from '@bible-strong/resource-domain/confessions'
import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import {
  isContentLanguage,
  pathsInEveryLanguage,
  type ContentLanguage,
  type LanguagePaths,
} from '../resources/contentLanguages'
import { keptLikeAPage } from '../resources/keptLikeAPage'
import { confessionsIdOf, confessionsSlug } from './confessionsAddresses'
import { readReferences, type ReferenceLink } from './confessionsReferences'
import {
  buildComparePath,
  buildConfessionsPath,
  buildDoctrinePath,
  buildTraditionPath,
  type ComparedTraditions,
} from './confessionsRoutes'

const CONFESSIONS_MEDIA_BASE_URL = 'https://media.bible-strong.app/confessions'
const CACHE_TTL_MS = 60 * 60 * 1000
const READ_TIMEOUT_MS = 8_000
const CLOSEST_TRADITIONS = 3

// ---------- What the pages are made of ----------

type ConfessionsPageBasis = { language: ContentLanguage; languagePaths: LanguagePaths }

export type NamedLink = { name: string; path: string }

export type DoctrineLink = { path: string; title: string; question: string }

export type ConfessionsHomePageData = ConfessionsPageBasis & {
  doctrineCount: number
  traditions: (NamedLink & { id: string; origin: string })[]
  groups: { title: string; doctrines: DoctrineLink[] }[]
  /** All Christians, in millions, and how they are counted. */
  total: number
  populations: { label: string; millions: number; source: string }[]
}

export type DoctrinePosition = {
  label: string
  /** The part of all Christians, in percent and as the page prints it. */
  share?: { value: number; text: string }
  traditions: NamedLink[]
  source?: string
  explanation?: string
}

export type DoctrinePageData = ConfessionsPageBasis & {
  id: string
  path: string
  /** The title of the page, and the shorter one of the lists. */
  title: string
  name: string
  question: string
  group: string
  intro: string
  common: string
  positions: DoctrinePosition[]
  voices?: {
    title: string
    intro: string
    items: { tradition: NamedLink; cells: { label: string; text: string }[]; source?: string }[]
  }
  /** The names of the two readings compared on each passage. */
  readings: [string, string]
  passages: { references: ReferenceLink[]; readings: [string, string] }[]
  heart: string[]
  history: { date: string; text: string }[]
  otherVerses: ReferenceLink[]
  sameGroup: DoctrineLink[]
}

export type TraditionRow = {
  doctrine: string
  path: string
  position: string
  /** How many other traditions hold it. */
  others: number
}

export type TraditionPageData = ConfessionsPageBasis & {
  id: string
  path: string
  name: string
  description: string
  origin: Tradition['origin']
  reference: string
  members: Tradition['members']
  about?: TraditionAbout
  shared: TraditionRow[]
  own: TraditionRow[]
  closest: { name: string; path: string; same: number; compared: number }[]
  comparePath: string
}

export type ComparePageData = ConfessionsPageBasis & {
  traditions: { id: string; name: string }[]
  selected: ComparedTraditions
  comparison?: {
    a: NamedLink
    b: NamedLink
    same: { doctrine: string; path: string; position: string }[]
    different: { doctrine: string; path: string; a: string; b: string }[]
  }
  /** On how many doctrines each pair agrees, one row per tradition; nothing against itself. */
  table: {
    name: string
    cells: ({ same: number; compared: number; path: string } | null)[]
  }[]
}

// ---------- Reads, kept by a server instance ----------

const mediaBaseUrl = () =>
  (process.env.CONFESSIONS_MEDIA_BASE_URL ?? CONFESSIONS_MEDIA_BASE_URL).replace(/\/+$/u, '')

const readText = async (path: string): Promise<string> => {
  const response = await fetch(`${mediaBaseUrl()}/${path}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(READ_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`CONFESSIONS_FILE_UNAVAILABLE: ${response.status} ${path}`)
  return response.text()
}

// What was read is kept, never the read itself: a Worker lets no request wait for what another
// one asked of the network.
let catalog: { at: number; text: string } | undefined
const contents = new Map<ContentLanguage, { hash: string; content: ConfessionsContent }>()

const readCatalog = async (): Promise<string> => {
  if (catalog && Date.now() - catalog.at < CACHE_TTL_MS) return catalog.text
  const text = await readText('catalog.json')
  catalog = { at: Date.now(), text }
  return text
}

/** French keeps « ? » and its like on the line of the word before them. */
const withFrenchSpaces = (text: string): string =>
  text.replace(/ (?=[?!;:»%])/gu, '\u00a0').replace(/« /gu, '«\u00a0')

/** The content of a language, read once per published file. */
const readContent = async (language: ContentLanguage): Promise<ConfessionsContent> => {
  const hash = readCatalogHash(await readCatalog(), language)
  if (!hash) throw new Error(`CONFESSIONS_LANGUAGE_UNPUBLISHED: ${language}`)
  const known = contents.get(language)
  if (known?.hash === hash) return known.content
  const text = await readText(`${language}/${hash}.json`)
  const content = parseConfessions(language === 'fr' ? withFrenchSpaces(text) : text)
  if (!content) throw new Error(`CONFESSIONS_FILE_UNREADABLE: ${language}/${hash}`)
  contents.set(language, { hash, content })
  return content
}

// ---------- Shaping ----------

const requireLanguage = (value: string): ContentLanguage => {
  if (!isContentLanguage(value)) throw notFound()
  return value
}

const doctrinePath = (language: ContentLanguage, id: string) =>
  buildDoctrinePath(language, confessionsSlug(language, 'doctrines', id))

const traditionPath = (language: ContentLanguage, id: string) =>
  buildTraditionPath(language, confessionsSlug(language, 'traditions', id))

const doctrineLink = (
  language: ContentLanguage,
  { id, title, question }: Doctrine
): DoctrineLink => ({ path: doctrinePath(language, id), title, question })

const traditionLink = (
  language: ContentLanguage,
  { traditions }: ConfessionsContent,
  id: string
): NamedLink => {
  const tradition = traditions.find(candidate => candidate.id === id)
  if (!tradition) throw new Error(`CONFESSIONS_TRADITION_UNKNOWN: ${id}`)
  return { name: tradition.name, path: traditionPath(language, id) }
}

const traditionRow = (
  language: ContentLanguage,
  { doctrine, position }: TraditionPosition
): TraditionRow => ({
  doctrine: doctrine.title,
  path: doctrinePath(language, doctrine.id),
  position: position.label,
  others: position.traditions.length - 1,
})

// ---------- Pages ----------

export const loadConfessionsHomePage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { language: string }) => data)
  .handler(async ({ data }): Promise<ConfessionsHomePageData> => {
    const language = requireLanguage(data.language)
    const content = await readContent(language)
    return {
      language,
      languagePaths: pathsInEveryLanguage(buildConfessionsPath),
      doctrineCount: content.doctrines.length,
      traditions: content.traditions.map(({ id, name, origin }) => ({
        id,
        name,
        path: traditionPath(language, id),
        origin: origin.year,
      })),
      groups: content.groups.map((title, at) => ({
        title,
        doctrines: content.doctrines
          .filter(({ group }) => group === at)
          .map(doctrine => doctrineLink(language, doctrine)),
      })),
      total: content.total,
      populations: Object.values(content.populations),
    }
  })

export const loadDoctrinePage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { language: string; slug: string }) => data)
  .handler(async ({ data }): Promise<DoctrinePageData> => {
    const language = requireLanguage(data.language)
    const id = confessionsIdOf(language, 'doctrines', data.slug)
    // The books of the Bible are known by their English names, whatever the page speaks.
    const [content, english] = await Promise.all([readContent(language), readContent('en')])
    const doctrine = content.doctrines.find(candidate => candidate.id === id)
    if (!doctrine) throw notFound()
    const debate = content.debates[id]
    if (!debate) throw new Error(`CONFESSIONS_DOCTRINE_WITHOUT_DEBATE: ${id}`)
    const original = english.debates[id]
    const { voices } = debate
    return {
      language,
      languagePaths: pathsInEveryLanguage(other => doctrinePath(other, id)),
      id,
      path: doctrinePath(language, id),
      title: debate.title,
      name: doctrine.title,
      question: debate.question,
      group: content.groups[doctrine.group] ?? '',
      intro: debate.intro,
      common: debate.common,
      positions: rankPositions(content, debate.positions).map(({ position, share }) => ({
        label: position.label,
        ...(share === null
          ? {}
          : { share: { value: share, text: formatShare(share, language, position.atLeast) } }),
        traditions: position.traditions.map(tradition =>
          traditionLink(language, content, tradition)
        ),
        ...(position.source ? { source: position.source } : {}),
        ...(position.explanation ? { explanation: position.explanation } : {}),
      })),
      ...(voices
        ? {
            voices: {
              title: voices.title,
              intro: voices.intro,
              items: voices.items.map(item => ({
                tradition: traditionLink(language, content, item.tradition),
                cells: voices.rows.flatMap(({ key, label }) =>
                  item.cells[key] ? [{ label, text: item.cells[key] }] : []
                ),
                ...(item.source ? { source: item.source } : {}),
              })),
            },
          }
        : {}),
      readings: debate.readings,
      passages: debate.passages.map(({ reference, readings }, at) => ({
        references: readReferences(
          language,
          reference,
          original?.passages[at]?.reference ?? ''
        ),
        readings,
      })),
      heart: debate.heart,
      history: debate.history,
      otherVerses: debate.otherVerses
        ? readReferences(language, debate.otherVerses, original?.otherVerses ?? '')
        : [],
      sameGroup: content.doctrines
        .filter(other => other.group === doctrine.group && other !== doctrine)
        .map(other => doctrineLink(language, other)),
    }
  })

export const loadTraditionPage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { language: string; slug: string }) => data)
  .handler(async ({ data }): Promise<TraditionPageData> => {
    const language = requireLanguage(data.language)
    const id = confessionsIdOf(language, 'traditions', data.slug)
    const content = await readContent(language)
    const tradition = content.traditions.find(candidate => candidate.id === id)
    if (!tradition) throw notFound()
    const { shared, own } = traditionProfile(content, id)
    return {
      language,
      languagePaths: pathsInEveryLanguage(other => traditionPath(other, id)),
      id,
      path: traditionPath(language, id),
      name: tradition.name,
      description: tradition.description,
      origin: tradition.origin,
      reference: tradition.reference,
      members: tradition.members,
      ...(tradition.about ? { about: tradition.about } : {}),
      shared: shared.map(row => traditionRow(language, row)),
      own: own.map(row => traditionRow(language, row)),
      closest: content.traditions
        .filter(other => other.id !== id)
        .map(other => ({ other, ...proximity(content.doctrines, id, other.id) }))
        .sort((left, right) => right.ratio - left.ratio)
        .slice(0, CLOSEST_TRADITIONS)
        .map(({ other, same, compared }) => ({
          name: other.name,
          path: buildComparePath(language, { a: id, b: other.id }),
          same,
          compared,
        })),
      comparePath: buildComparePath(language, { a: id }),
    }
  })

export const loadComparePage = createServerFn({ method: 'GET' })
  .middleware([keptLikeAPage])
  .validator((data: { language: string } & ComparedTraditions) => data)
  .handler(async ({ data }): Promise<ComparePageData> => {
    const language = requireLanguage(data.language)
    const content = await readContent(language)
    const { doctrines, traditions } = content
    const { a, b } = data
    const compared = a && b && a !== b ? { a, b } : undefined
    const answered = compared
      ? doctrines.flatMap(doctrine => {
          const left = positionOf(doctrine, compared.a)
          const right = positionOf(doctrine, compared.b)
          return left < 0 || right < 0 ? [] : [{ doctrine, left, right }]
        })
      : []
    return {
      language,
      languagePaths: pathsInEveryLanguage(other => buildComparePath(other, { a, b })),
      traditions: traditions.map(({ id, name }) => ({ id, name })),
      selected: { ...(a ? { a } : {}), ...(b ? { b } : {}) },
      ...(compared
        ? {
            comparison: {
              a: traditionLink(language, content, compared.a),
              b: traditionLink(language, content, compared.b),
              same: answered
                .filter(({ left, right }) => left === right)
                .map(({ doctrine, left }) => ({
                  doctrine: doctrine.title,
                  path: doctrinePath(language, doctrine.id),
                  position: doctrine.positions[left]!.label,
                })),
              different: answered
                .filter(({ left, right }) => left !== right)
                .map(({ doctrine, left, right }) => ({
                  doctrine: doctrine.title,
                  path: doctrinePath(language, doctrine.id),
                  a: doctrine.positions[left]!.label,
                  b: doctrine.positions[right]!.label,
                })),
            },
          }
        : {}),
      table: compared
        ? []
        : traditions.map(row => ({
            name: row.name,
            cells: traditions.map(column => {
              if (column === row) return null
              const { same, compared: total } = proximity(doctrines, row.id, column.id)
              return {
                same,
                compared: total,
                path: buildComparePath(language, { a: row.id, b: column.id }),
              }
            }),
          })),
    }
  })

/** Every doctrine and tradition that has a page, for the sitemap. */
export const listConfessionsPages = async (): Promise<
  { kind: 'doctrines' | 'traditions'; id: string }[]
> => {
  const { doctrines, traditions } = await readContent('en')
  return [
    ...traditions.map(({ id }) => ({ kind: 'traditions' as const, id })),
    ...doctrines.map(({ id }) => ({ kind: 'doctrines' as const, id })),
  ]
}
