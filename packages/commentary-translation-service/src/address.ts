import {
  getCommentaryByPublicationId,
  type CommentaryCatalogEntry,
  type CommentaryLanguage,
} from '@bible-strong/resource-catalog/commentaries'
import {
  canTranslateCommentary,
  type CommentaryTranslationLanguage,
} from '@bible-strong/resource-catalog/commentary-translation'

/** Raised when the same text must be translated again: every translation kept is then left behind. */
const RECIPE = 1

export type Asked = {
  target: CommentaryTranslationLanguage
  source: CommentaryLanguage
  entry: CommentaryCatalogEntry
  book: number
  chapter: number
  /** As `createCommentarySectionId` names it. */
  sectionId: string
}

const ADDRESS =
  /^\/v1\/([a-z]{2})\/([A-Za-z0-9][A-Za-z0-9-]{1,63})\/(fr|en)\/([1-9]\d?)\/(\d{1,3})\/(\d{1,3}-\d{1,3}(?:-\d{1,3})?)$/u

/** `/v1/<target>/<commentary>/<source>/<book>/<chapter>/<verses>`, of a work that may be translated. */
export const askedBy = (path: string): Asked | undefined => {
  const [, target, work, from, book, chapter, verses] = ADDRESS.exec(path) ?? []
  const source = from as CommentaryLanguage
  const entry = work && getCommentaryByPublicationId(work, source)
  if (!entry || !canTranslateCommentary(entry, source, target)) return undefined
  return {
    target: target as CommentaryTranslationLanguage,
    source,
    entry,
    book: Number(book),
    chapter: Number(chapter),
    sectionId: `${work}-${source}-${book}-${chapter}-${verses}`,
  }
}

/** Where a translation is kept: a corrected text gets another one, and only that text. */
export const keptAt = async ({ target, entry, sectionId }: Asked, content: string) => {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${RECIPE}\n${content}`)
  )
  const digest = Array.from(new Uint8Array(bytes).slice(0, 10), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('')
  return `${target}/${entry.publicationId}/${sectionId}.${digest}.json`
}
