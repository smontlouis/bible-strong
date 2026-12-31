import type { Study } from '~redux/modules/user'

/** Verses a Study cites, in the numbering of `version` when it is known. */
export type StudyVerses = { verseKeys: string[]; version?: string }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object'

const readVerses = (value: unknown): StudyVerses[] => {
  if (!isRecord(value)) return []
  const { verses, verseKeys = verses, version } = value
  if (!Array.isArray(verseKeys)) return []
  return [
    {
      verseKeys: verseKeys.filter(key => typeof key === 'string'),
      ...(typeof version === 'string' && { version }),
    },
  ]
}

const readEntity = (value: unknown) => (isRecord(value) ? readVerses(value.endpoint) : [])

// A Study is read again only once it is written: every one of them is looked at for each passage.
const cited = new WeakMap<object, StudyVerses[]>()

/** The verses cited in the text of a Study: quoted, named, or those of a commentary quoted in it. */
export const getStudyVerses = (content: Study['content']): StudyVerses[] => {
  const ops = content?.ops
  if (!ops) return []
  const known = cited.get(ops)
  if (known) return known
  // An old Study may hold them as an object.
  const verses = Object.values(ops).flatMap(op => {
    if (!isRecord(op)) return []
    const { insert, attributes } = op
    return [insert, attributes].flatMap(part =>
      isRecord(part)
        ? [
            ...readVerses(part['block-verse']),
            ...readVerses(part['inline-verse']),
            ...readEntity(part['block-entity']),
            ...readEntity(part['inline-entity']),
          ]
        : []
    )
  })
  cited.set(ops, verses)
  return verses
}
