import type { TagsObj } from '~common/types'
import { compareText } from '~helpers/compareText'
import { deltaToPlainText } from '~helpers/deltaToPlainText'
import type { RelationEndpoint } from '~features/studyRelations/domain'
import type { UserState } from '~redux/modules/user'

/**
 * One study object of the reader's own, whatever its kind, in one read-only shape: what a feature
 * needs to find it by passage or by words and to show or quote it. Built from the store, never
 * stored. Its key is the key of the object as a Relation endpoint (`note:…`, `study:…`), so a
 * relation and an item name the same object.
 */
export type UserItemKind = 'note' | 'wordAnnotation' | 'study' | 'link' | 'highlight' | 'bookmark'

export type UserItem = {
  key: string
  kind: UserItemKind
  /** Verse keys (`book-chapter-verse`) the object is attached to, sorted; empty when none. */
  verseKeys: string[]
  /** A chapter (`book-chapter`) marked as a whole, for a bookmark without a verse. */
  chapterKey?: string
  title: string
  /** Plain text: a note's text, a study flattened, the words of a word annotation, a link's URL. */
  text: string
  /** Tag names, sorted. */
  tags: string[]
  /** The colour of a highlight or a word annotation, with the name the reader gave it, if any. */
  color?: { id: string; name?: string }
  /** Last change, in milliseconds. */
  date: number
  version?: string
}

type Bible = UserState['bible']

export type UserItemsSource = Pick<
  Bible,
  'notes' | 'highlights' | 'wordAnnotations' | 'links' | 'studies' | 'relations' | 'tags'
> & {
  bookmarks?: Bible['bookmarks']
  settings?: Partial<Pick<Bible['settings'], 'defaultColorNames' | 'customHighlightColors'>>
}

const VERSE_KEY = /^\d+-\d+-\d+$/

const compareVerseKeys = (left: string, right: string) => {
  const a = left.split('-').map(Number)
  const b = right.split('-').map(Number)
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}

const sortedVerseKeys = (keys: Iterable<string>) =>
  [...new Set(keys)].filter(key => VERSE_KEY.test(key)).sort(compareVerseKeys)

/** The verse keys written in a legacy key such as `43-3-16/43-3-17`. */
const verseKeysOfKey = (key: string) => key.split('/').filter(part => VERSE_KEY.test(part))

const endpointItemKey = (endpoint: RelationEndpoint): string | undefined => {
  switch (endpoint.type) {
    case 'note':
      return `note:${endpoint.noteId}`
    case 'study':
      return `study:${endpoint.studyId}`
    case 'externalLink':
      return `externalLink:${endpoint.linkId}`
    case 'annotation':
      return `annotation:${endpoint.annotationId}`
    default:
      return undefined
  }
}

/** The verses each object is related to, system relations (a note's passage) and the reader's own. */
const relatedVerseKeys = (relations: Bible['relations'] = {}) => {
  const byItem = new Map<string, Set<string>>()
  for (const relation of Object.values(relations)) {
    if (relation.deletedAt) continue
    const verse = relation.endpoints.find(endpoint => endpoint.type === 'verse')
    if (verse?.type !== 'verse') continue
    for (const endpoint of relation.endpoints) {
      const key = endpointItemKey(endpoint)
      if (!key) continue
      const keys = byItem.get(key) ?? new Set<string>()
      for (const verseKey of verse.verseKeys) keys.add(verseKey)
      byItem.set(key, keys)
    }
  }
  return byItem
}

const tagNames = (entityTags: TagsObj | undefined, tags: Bible['tags'] = {}) =>
  [
    ...new Set(
      Object.entries(entityTags || {})
        .map(([id, tag]) => tags[id]?.name || tag?.name)
        .filter((name): name is string => typeof name === 'string' && !!name.trim())
    ),
  ].sort((a, b) => compareText(a, b))

const colorOf = (
  id: string,
  settings: UserItemsSource['settings']
): { id: string; name?: string } => {
  const named = id.startsWith('color')
    ? settings?.defaultColorNames?.[id as keyof NonNullable<typeof settings.defaultColorNames>]
    : settings?.customHighlightColors?.find(color => color.id === id)?.name
  // Corrupted synced data can hold objects here (see useColorInfo).
  return typeof named === 'string' && named.trim() ? { id, name: named.trim() } : { id }
}

const studyText = (study: Bible['studies'][string]) => {
  const ops = study.content?.ops
  if (!ops) return ''
  return deltaToPlainText(ops as Parameters<typeof deltaToPlainText>[0]).trim()
}

/**
 * Every study object of the reader as a UserItem. Highlights laid down together (same moment,
 * colour and Bible) make one item, as the highlights list groups them.
 */
export function buildUserItems(source: UserItemsSource): UserItem[] {
  const related = relatedVerseKeys(source.relations)
  const attached = (key: string, own: string[] = []) =>
    sortedVerseKeys([...own, ...(related.get(key) ?? [])])
  const items: UserItem[] = []

  for (const [noteId, note] of Object.entries(source.notes || {})) {
    const key = `note:${noteId}`
    const annotation = noteId.startsWith('annotation:')
      ? source.wordAnnotations?.[noteId.slice('annotation:'.length)]
      : undefined
    const own = annotation ? annotation.ranges.map(range => range.verseKey) : verseKeysOfKey(noteId)
    items.push({
      key,
      kind: 'note',
      verseKeys: attached(key, own),
      title: (note.title || '').trim(),
      text: (note.description || '').trim(),
      tags: tagNames(note.tags, source.tags),
      date: Number(note.date || 0),
      version: note.version,
    })
  }

  for (const [annotationId, annotation] of Object.entries(source.wordAnnotations || {})) {
    const key = `annotation:${annotationId}`
    const words = annotation.ranges
      .map(range => range.text?.trim())
      .filter(Boolean)
      .join(' … ')
    items.push({
      key,
      kind: 'wordAnnotation',
      verseKeys: attached(
        key,
        annotation.ranges.map(range => range.verseKey)
      ),
      title: words,
      text: words,
      tags: tagNames(annotation.tags, source.tags),
      color: annotation.color ? colorOf(annotation.color, source.settings) : undefined,
      date: Number(annotation.date || 0),
      version: annotation.version,
    })
  }

  for (const [studyId, study] of Object.entries(source.studies || {})) {
    const id = study.id || studyId
    const key = `study:${id}`
    items.push({
      key,
      kind: 'study',
      verseKeys: attached(key),
      title: (study.title || '').trim(),
      text: studyText(study),
      tags: tagNames(study.tags, source.tags),
      date: Number(study.modified_at || study.created_at || 0),
    })
  }

  for (const [linkId, link] of Object.entries(source.links || {})) {
    const key = `externalLink:${linkId}`
    items.push({
      key,
      kind: 'link',
      verseKeys: attached(key, verseKeysOfKey(linkId)),
      // The site's own description is left out: it is written by a third party.
      title: (link.customTitle || link.ogData?.title || '').trim(),
      text: link.url || '',
      tags: tagNames(link.tags, source.tags),
      date: Number(link.date || 0),
      version: link.version,
    })
  }

  const highlightGroups = new Map<string, UserItem>()
  for (const [verseKey, highlight] of Object.entries(source.highlights || {})) {
    if (!VERSE_KEY.test(verseKey) || !highlight?.color) continue
    const groupKey = `${highlight.date}|${highlight.color}|${highlight.version ?? ''}`
    const group = highlightGroups.get(groupKey) ?? {
      key: '',
      kind: 'highlight' as const,
      verseKeys: [],
      title: '',
      text: '',
      tags: [],
      color: colorOf(highlight.color, source.settings),
      date: Number(highlight.date || 0),
      version: highlight.version,
    }
    group.verseKeys.push(verseKey)
    group.tags = [...new Set([...group.tags, ...tagNames(highlight.tags, source.tags)])]
    highlightGroups.set(groupKey, group)
  }
  for (const group of highlightGroups.values()) {
    group.verseKeys = sortedVerseKeys(group.verseKeys)
    group.key = `highlight:${group.verseKeys.join('/')}`
    group.title = group.color?.name || ''
    group.tags.sort((a, b) => compareText(a, b))
    items.push(group)
  }

  for (const [bookmarkId, bookmark] of Object.entries(source.bookmarks || {})) {
    if (!bookmark?.book || !bookmark.chapter) continue
    const verse = bookmark.verse ? `${bookmark.book}-${bookmark.chapter}-${bookmark.verse}` : ''
    items.push({
      key: `bookmark:${bookmark.id || bookmarkId}`,
      kind: 'bookmark',
      verseKeys: verse ? [verse] : [],
      chapterKey: verse ? undefined : `${bookmark.book}-${bookmark.chapter}`,
      title: (bookmark.name || '').trim(),
      text: '',
      tags: [],
      date: Number(bookmark.date || 0),
      version: bookmark.version,
    })
  }

  return items
}
