import type { SelectedCode } from '~common/types'
import {
  areStrongIdentitiesEqual,
  getStrongReferenceNumber,
  STRONG_IDENTITY_KINDS,
  type StrongIdentity,
} from './strongIdentities'

export type StrongSelection = SelectedCode & {
  version: string
  identities: StrongIdentity[]
  occurrenceId?: string
  morphologies?: StrongSelectionMorphology[]
  word?: string
  chapter?: number
  verse?: number
}

export type StrongSelectionMorphology = {
  identity: StrongIdentity
  codes: string[]
}

export type StrongSelectionMorphologySource = {
  identities: readonly StrongIdentity[]
  morphology?: string
}

export type StrongSelectionContext = {
  occurrenceId?: string
  word?: string
  chapter?: string | number
  verse?: string | number
  morphologies?: readonly StrongSelectionMorphology[]
}

export const isSameSelectedStrongReference = (
  current: SelectedCode | null | undefined,
  next: Pick<SelectedCode, 'reference'>
): boolean => {
  if (!current) return false

  const currentReference = getStrongReferenceNumber(current.reference)
  const nextReference = getStrongReferenceNumber(next.reference)

  return Boolean(currentReference && nextReference && currentReference === nextReference)
}

/**
 * Entries that come with nearly every phrase and say nothing of it on their own: the Greek
 * article, the Hebrew object marker, and the Hebrew prefixes the extended codes number from 9000.
 */
export const isGrammaticalStrongIdentity = (identity: StrongIdentity): boolean => {
  const language = identity.code.trim().charAt(0).toUpperCase()
  const number = Number(getStrongReferenceNumber(identity.code))
  return (
    (language === 'G' && number === 3588) ||
    (language === 'H' && (number === 853 || number >= 9000))
  )
}

/**
 * The entries a Strong tag stands for: its lexical words, leaving aside the article or prefix
 * merged with them. A tag made only of grammatical entries stands for those.
 */
const getLexicalStrongIdentities = <Identity extends StrongIdentity>(
  identities: readonly Identity[]
): Identity[] => {
  const lexical = identities.filter(identity => !isGrammaticalStrongIdentity(identity))
  return lexical.length ? lexical : [...identities]
}

const normalizeStrongIdentity = (
  identity: StrongIdentity,
  book: number
): StrongIdentity | undefined => {
  const code = identity.code.trim()
  // The letter case of a sense suffix is part of the identity: `H2148v` is not `H2148V`.
  const normalizedCode = /^[HG]\d+[A-Z]*$/iu.test(code)
    ? `${code[0].toUpperCase()}${code.slice(1)}`
    : /^\d+$/u.test(code)
      ? `${book <= 39 ? 'H' : 'G'}${code}`
      : undefined

  if (!normalizedCode) return undefined

  return { kind: identity.kind, code: normalizedCode }
}

/**
 * Whether a Strong tag shows as selected: it stands for the selected word. The article or prefix
 * merged with a word does not count, so tapping `G3588 · G2316` does not light every `G3588`.
 */
export const isStrongTagSelected = (
  selectedCode: Pick<SelectedCode, 'reference'> | null | undefined,
  identities: readonly StrongIdentity[],
  bookValue: string | number
): boolean => {
  const selectedReference = getStrongReferenceNumber(selectedCode?.reference ?? '')
  if (!selectedReference) return false

  const book = Number(bookValue)
  const normalizedIdentities = identities.flatMap(identity => {
    const normalized = normalizeStrongIdentity(identity, book)
    return normalized ? [normalized] : []
  })
  return getLexicalStrongIdentities(normalizedIdentities).some(
    identity => getStrongReferenceNumber(identity.code) === selectedReference
  )
}

const isStrongIdentityKind = (kind: unknown): kind is StrongIdentity['kind'] =>
  typeof kind === 'string' &&
  STRONG_IDENTITY_KINDS.includes(kind as (typeof STRONG_IDENTITY_KINDS)[number])

const isStrongIdentity = (identity: unknown): identity is StrongIdentity => {
  if (typeof identity !== 'object' || identity === null) return false
  const candidate = identity as Record<string, unknown>
  return isStrongIdentityKind(candidate.kind) && typeof candidate.code === 'string'
}

const isStrongSelectionMorphology = (
  morphology: unknown
): morphology is StrongSelectionMorphology => {
  if (typeof morphology !== 'object' || morphology === null) return false
  const candidate = morphology as Record<string, unknown>
  return (
    isStrongIdentity(candidate.identity) &&
    Array.isArray(candidate.codes) &&
    candidate.codes.every(code => typeof code === 'string')
  )
}

const getStrongIdentityFamily = (identity: StrongIdentity): string => {
  const prefix = identity.code.trim().toUpperCase().match(/^[HG]/u)?.[0] ?? ''
  const reference = getStrongReferenceNumber(identity.code) ?? identity.code.trim().toUpperCase()
  return `${prefix}:${reference}`
}

export const collectStrongSelectionMorphologies = (
  identities: readonly StrongIdentity[],
  sources: readonly StrongSelectionMorphologySource[]
): StrongSelectionMorphology[] =>
  identities.flatMap(identity => {
    const family = getStrongIdentityFamily(identity)
    const codes = [
      ...new Set(
        sources.flatMap(source => {
          const morphology = source.morphology?.trim()
          if (!morphology) return []
          return source.identities.some(
            sourceIdentity => getStrongIdentityFamily(sourceIdentity) === family
          )
            ? [morphology]
            : []
        })
      ),
    ]
    return codes.length ? [{ identity, codes }] : []
  })

export const getStrongSelectionMorphologyCodes = (
  morphologies: readonly StrongSelectionMorphology[],
  identity: StrongIdentity
): string[] =>
  morphologies.find(morphology => areStrongIdentitiesEqual(morphology.identity, identity))?.codes ??
  []

export const createStrongSelection = (
  identities: readonly StrongIdentity[],
  bookValue: string | number,
  versionValue: string,
  context: StrongSelectionContext = {}
): StrongSelection | undefined => {
  const book = Number(bookValue)
  const version = versionValue.trim()
  if (!Number.isInteger(book) || book < 1 || book > 66) return undefined
  if (!version) return undefined

  const normalizedIdentities: StrongIdentity[] = []
  for (const identity of identities) {
    const normalized = normalizeStrongIdentity(identity, book)
    if (
      normalized &&
      !normalizedIdentities.some(candidate => areStrongIdentitiesEqual(candidate, normalized))
    ) {
      normalizedIdentities.push(normalized)
    }
  }
  // The tag is selected for its word, not for the article merged before it (`G3588 · G2316`).
  const reference = getStrongReferenceNumber(
    getLexicalStrongIdentities(normalizedIdentities)[0]?.code ?? ''
  )

  if (!reference || normalizedIdentities.length === 0) return undefined

  const chapter = Number(context.chapter)
  const verse = Number(context.verse)
  const occurrenceId = context.occurrenceId?.trim()
  const word = context.word?.trim()
  const morphologies: StrongSelectionMorphology[] = []
  for (const morphology of context.morphologies ?? []) {
    const normalizedIdentity = normalizeStrongIdentity(morphology.identity, book)
    const selectedIdentity = normalizedIdentity
      ? normalizedIdentities.find(identity =>
          areStrongIdentitiesEqual(identity, normalizedIdentity)
        )
      : undefined
    if (!selectedIdentity) continue

    const codes = [...new Set(morphology.codes.map(code => code.trim()).filter(Boolean))]
    if (!codes.length) continue

    const existing = morphologies.find(candidate =>
      areStrongIdentitiesEqual(candidate.identity, selectedIdentity)
    )
    if (existing) {
      existing.codes = [...new Set([...existing.codes, ...codes])]
    } else {
      morphologies.push({ identity: selectedIdentity, codes })
    }
  }
  return {
    book,
    reference,
    identities: normalizedIdentities,
    version,
    ...(occurrenceId ? { occurrenceId } : {}),
    ...(morphologies.length ? { morphologies } : {}),
    ...(word ? { word } : {}),
    ...(Number.isInteger(chapter) && chapter > 0 ? { chapter } : {}),
    ...(Number.isInteger(verse) && verse > 0 ? { verse } : {}),
  }
}

export const getStrongSelectionPayload = (payload: unknown): StrongSelection | undefined => {
  if (typeof payload !== 'object' || payload === null) return undefined

  const candidate = payload as Record<string, unknown>
  if (!Array.isArray(candidate.identities) || !candidate.identities.every(isStrongIdentity)) {
    return undefined
  }
  if (typeof candidate.book !== 'number' && typeof candidate.book !== 'string') return undefined
  if (typeof candidate.version !== 'string') return undefined
  if (
    candidate.morphologies !== undefined &&
    (!Array.isArray(candidate.morphologies) ||
      !candidate.morphologies.every(isStrongSelectionMorphology))
  ) {
    return undefined
  }

  return createStrongSelection(candidate.identities, candidate.book, candidate.version, {
    occurrenceId: typeof candidate.occurrenceId === 'string' ? candidate.occurrenceId : undefined,
    word: typeof candidate.word === 'string' ? candidate.word : undefined,
    chapter:
      typeof candidate.chapter === 'number' || typeof candidate.chapter === 'string'
        ? candidate.chapter
        : undefined,
    verse:
      typeof candidate.verse === 'number' || typeof candidate.verse === 'string'
        ? candidate.verse
        : undefined,
    morphologies: candidate.morphologies as StrongSelectionMorphology[] | undefined,
  })
}

const getLexicalIdentities = ({ identities }: Pick<StrongSelection, 'identities'>) =>
  identities.filter(identity => !isGrammaticalStrongIdentity(identity))

/** The word pressed stands for several entries, the grammatical ones left out. */
export const hasSeveralStrongEntries = (selection: Pick<StrongSelection, 'identities'>) =>
  getLexicalIdentities(selection).length > 1

/** The entry of the word pressed: the one of the number pressed, else its first one. */
export const getStrongSelectionEntry = (selection: StrongSelection) => {
  const candidates = [...getLexicalIdentities(selection), ...selection.identities]
  const identity =
    candidates.find(({ code }) => isSameSelectedStrongReference(selection, { reference: code })) ??
    candidates[0]
  if (!identity) return undefined
  return {
    identityKind: identity.kind,
    identityCode: identity.code,
    reference: identity.code,
    book: selection.book,
    bibleVersion: selection.version,
    clickedWord: selection.word,
    bibleChapter: selection.chapter,
    bibleVerse: selection.verse,
    morphologyCodes: selection.morphologies?.find(morphology =>
      areStrongIdentitiesEqual(morphology.identity, identity)
    )?.codes,
  }
}
