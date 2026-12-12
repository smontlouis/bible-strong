import {
  getOpenableActionForRelationEndpoint,
  type OpenableStudyObjectAction,
} from '~features/studyRelations/openableStudyObjects'
import type { UserState } from '~redux/modules/user'

type Bible = UserState['bible']

export type UserItemOpenSource = Pick<Bible, 'notes' | 'studies' | 'links' | 'wordAnnotations'> & {
  bookmarks?: Bible['bookmarks']
}

const MISSING: OpenableStudyObjectAction = {
  type: 'toast',
  messageKey: 'assistant.personal.missing',
}

const VERSE_KEY = /^\d+-\d+-\d+$/

/**
 * What opening a user item does, from its key (userItems.ts): the same pages as its relations
 * (openableStudyObjects.ts). An item deleted since it was cited says so.
 */
export function userItemAction(key: string, source: UserItemOpenSource): OpenableStudyObjectAction {
  const at = key.indexOf(':')
  const kind = key.slice(0, at)
  const id = key.slice(at + 1)
  if (at < 1 || !id) return { type: 'none' }
  switch (kind) {
    case 'note':
      return source.notes?.[id] ? { type: 'note', noteId: id } : MISSING
    case 'study':
      return source.studies?.[id] ||
        Object.values(source.studies || {}).some(study => study?.id === id)
        ? getOpenableActionForRelationEndpoint({ type: 'study', studyId: id })
        : MISSING
    case 'externalLink':
      return source.links?.[id]
        ? getOpenableActionForRelationEndpoint({
            type: 'externalLink',
            linkId: id,
            sourceKey: '',
            url: '',
          })
        : MISSING
    case 'annotation':
      return source.wordAnnotations?.[id]
        ? getOpenableActionForRelationEndpoint(
            { type: 'annotation', annotationId: id },
            { wordAnnotations: source.wordAnnotations }
          )
        : MISSING
    case 'highlight': {
      // Highlights laid down together are one item; their verses are its key.
      const verseKeys = id.split('/').filter(part => VERSE_KEY.test(part))
      return verseKeys.length
        ? getOpenableActionForRelationEndpoint({ type: 'verse', verseKeys })
        : { type: 'none' }
    }
    case 'bookmark': {
      const bookmark =
        source.bookmarks?.[id] ||
        Object.values(source.bookmarks || {}).find(item => item?.id === id)
      if (!bookmark?.book || !bookmark.chapter) return MISSING
      return getOpenableActionForRelationEndpoint({
        type: 'verse',
        verseKeys: [`${bookmark.book}-${bookmark.chapter}-${bookmark.verse || 1}`],
        version: bookmark.version,
      })
    }
    default:
      return { type: 'none' }
  }
}
