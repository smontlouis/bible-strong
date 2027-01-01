import type { RelationsObj } from './domain'

/** Verses a note or a Study is related to, in the numbering of `version` when it is known. */
export type RelatedVerses = { verseKeys: string[]; version?: string }

/** The verses each note, or each Study, was related to by the reader, by its id. */
export const getRelatedVerses = (
  relations: RelationsObj,
  type: 'note' | 'study'
): Map<string, RelatedVerses[]> => {
  const byId = new Map<string, RelatedVerses[]>()
  for (const { endpoints } of Object.values(relations ?? {})) {
    const verse = endpoints.find(endpoint => endpoint.type === 'verse')
    if (verse?.type !== 'verse') continue
    for (const endpoint of endpoints) {
      const id =
        endpoint.type === 'note'
          ? endpoint.noteId
          : endpoint.type === 'study'
            ? endpoint.studyId
            : undefined
      if (!id || endpoint.type !== type) continue
      const { verseKeys, version } = verse
      byId.set(id, [...(byId.get(id) ?? []), { verseKeys, ...(version && { version }) }])
    }
  }
  return byId
}
