import type { StrongLexiconListedEntity } from '@bible-strong/resource-domain/strong-lexicon'
import type { EntityScope } from './catalogScopes'
import type { CatalogResult } from './catalogSearch'
import { entityAliases } from './entityAliases'

/** Below this, a word is too short to be looked for in the lines that describe the entities. */
const MIN_DESCRIPTION_QUERY_LENGTH = 3

type SearchableName = { label: string; words: string[]; compact: string }

type SearchableEntity = {
  entity: StrongLexiconListedEntity
  scope: EntityScope
  /** Its listed name first, then its other names and its English one. */
  names: SearchableName[]
}

const words = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

const toSearchableName = (label: string): SearchableName => {
  const parts = words(label)
  return { label, words: parts, compact: parts.join('') }
}

/** Peoples and spiritual beings are listed with the people; months, stars or instruments are not. */
const getScope = ({ category }: StrongLexiconListedEntity): EntityScope | undefined =>
  category === 'place' ? 'place' : category === 'other' ? undefined : 'person'

/** The names of every person and place, normalized once for all the searches. */
export const indexEntities = (entities: readonly StrongLexiconListedEntity[]): SearchableEntity[] =>
  entities
    .flatMap(entity => {
      const scope = getScope(entity)
      if (!scope || !entity.name) return []
      const englishName = entity.uniqueName.split('@')[0]!.replace(/_+/gu, ' ')
      return [
        {
          entity,
          scope,
          names: [entity.name, ...(entityAliases[entity.uniqueName] ?? []), englishName].map(
            toSearchableName
          ),
        },
      ]
    })
    // The best known first: Joshua the son of Nun before the owner of a field at Beth-Shemesh.
    .sort((left, right) => right.entity.chapterCount - left.entity.chapterCount)

/** 0: the whole name; 1: its beginning; 2: words inside it. */
const rankName = (name: SearchableName, asked: SearchableName): number | undefined => {
  if (name.compact === asked.compact) return 0
  if (name.compact.startsWith(asked.compact)) return 1
  return asked.words.every(word => name.words.some(part => part.startsWith(word))) ? 2 : undefined
}

const findName = (names: SearchableName[], asked: SearchableName) =>
  names.reduce<{ rank: number; label: string; index: number } | undefined>((best, name, index) => {
    const rank = rankName(name, asked)
    return rank === undefined || (best && best.rank <= rank)
      ? best
      : { rank, label: name.label, index }
  }, undefined)

const toResult = (
  { entity, scope }: SearchableEntity,
  language: string,
  match: CatalogResult['match'],
  otherName?: string
): CatalogResult => ({
  id: `entity:${entity.uniqueName}`,
  type: scope,
  title: entity.name,
  subtitle: [otherName, entity.brief].filter(Boolean).join(' · ') || undefined,
  match,
  picture: {
    kind: 'entity',
    uniqueName: entity.uniqueName,
    category: entity.category,
    type: entity.type,
  },
  route: {
    pathname: '/strong/entity',
    params: { entityKey: entity.uniqueName, language },
  },
})

/**
 * The persons or the places a query names, the closest name first, then the best known. When none
 * is named so, those whose name and one-line description carry the words together (« roi de Juda »,
 * « Marie sœur de Marthe »). Without a query, all of them.
 */
export function searchEntities(
  index: readonly SearchableEntity[],
  scope: EntityScope,
  query: string,
  language: string
): CatalogResult[] {
  const candidates = index.filter(candidate => candidate.scope === scope)
  if (!query.trim()) return candidates.map(candidate => toResult(candidate, language, 'name'))
  const asked = toSearchableName(query)
  if (!asked.compact) return []

  const named = candidates.flatMap(candidate => {
    const found = findName(candidate.names, asked)
    return found ? [{ candidate, found }] : []
  })
  if (named.length)
    return named
      .sort((left, right) => left.found.rank - right.found.rank)
      .map(({ candidate, found }) => {
        const aliasCount = candidate.names.length - 2
        const otherName = found.index > 0 && found.index <= aliasCount ? found.label : undefined
        return toResult(candidate, language, found.rank === 0 ? 'exact' : 'name', otherName)
      })

  if (asked.compact.length < MIN_DESCRIPTION_QUERY_LENGTH) return []
  return candidates.flatMap(candidate => {
    const description = [
      ...candidate.names.flatMap(name => name.words),
      ...words(candidate.entity.brief),
    ]
    return asked.words.every(word => description.some(part => part.startsWith(word)))
      ? [toResult(candidate, language, 'description')]
      : []
  })
}
