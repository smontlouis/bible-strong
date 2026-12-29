import {
  COMMENTARY_CATALOG_BY_ID,
  type CommentaryCatalogEntry,
} from '@bible-strong/resource-catalog/commentaries'
import type { CommentaryResourceSection } from '~features/resources/commentaryAccess'
import {
  commentaryResourceKey,
  resourceChapterOpensReaderChapter,
  resourceChaptersForReaderChapter,
  resourceRangeInReaderChapter,
  type ReaderChapter,
} from '~features/resources/resourceNumbering'
import { getCommentarySectionsForVerses } from './commentaryResourceNavigation'
import { parseCommentaryProjectionId, type CommentaryProjectionId } from './commentarySelection'

/** A chapter of a commentary to read for a chapter of a Bible, which it may number otherwise. */
export type PassageCommentaryChapter = {
  projectionId: CommentaryProjectionId
  resourceId: string
  language: 'fr' | 'en'
  entry: CommentaryCatalogEntry
  chapter: number
}

/** A section of a commentary, its verses in the numbering of the Bible read. */
export type PassageCommentarySection = Omit<PassageCommentaryChapter, 'resourceId'> & {
  id: string
  preview: string
  rangeStartVerse: number
  rangeEndVerse: number
}

export const getPassageCommentaryChapters = (
  reader: ReaderChapter,
  projectionIds: readonly string[]
): PassageCommentaryChapter[] =>
  projectionIds.flatMap(value => {
    const projection = parseCommentaryProjectionId(value)
    const entry = projection && COMMENTARY_CATALOG_BY_ID.get(projection.resourceId)
    if (!entry) return []
    return resourceChaptersForReaderChapter(
      reader,
      commentaryResourceKey(projection.resourceId)
    ).map(chapter => ({ ...projection, entry, chapter }))
  })

/**
 * What several commentaries say of a chapter, or of some of its verses, in the order of the text:
 * what bears on a passage comes before what bears on a part of it.
 */
export const collectPassageCommentaries = ({
  reader,
  verses,
  chapterVerseCount,
  chapters,
}: {
  reader: ReaderChapter
  /** None: the whole chapter. */
  verses: readonly number[]
  chapterVerseCount?: number
  chapters: readonly (PassageCommentaryChapter & {
    sections: readonly CommentaryResourceSection[]
  })[]
}): PassageCommentarySection[] =>
  chapters
    .flatMap(({ projectionId, resourceId, language, entry, chapter, sections }) => {
      const resource = commentaryResourceKey(resourceId)
      const own = sections.flatMap((section): PassageCommentarySection[] => {
        const isIntroduction = section.rangeEndVerse === 0
        const range = isIntroduction
          ? resourceChapterOpensReaderChapter(reader, resource, chapter) && { start: 0, end: 0 }
          : resourceRangeInReaderChapter(reader, resource, chapter, {
              start: section.rangeStartVerse,
              end: section.rangeEndVerse,
            })
        if (!range) return []
        return [
          {
            projectionId,
            language,
            entry,
            chapter,
            id: section.id,
            preview: section.preview,
            rangeStartVerse: range.start,
            rangeEndVerse: range.end,
          },
        ]
      })
      return verses.length ? getCommentarySectionsForVerses(own, verses, chapterVerseCount) : own
    })
    .sort(
      (left, right) =>
        left.rangeStartVerse - right.rangeStartVerse || right.rangeEndVerse - left.rangeEndVerse
    )
