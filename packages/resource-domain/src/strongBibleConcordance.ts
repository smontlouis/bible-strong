/**
 * The identities a concordance reference may name, in the order they are tried.
 *
 * A number without a sense suffix (`H2895`) names the classic Strong and the STEP extended
 * Strong of the same spelling: a word the French text tags `H2896` that STEP reads as the verb
 * `H2895` only carries `H2895` as an eStrong (Genesis 1:4). See
 * `pickStrongBibleConcordanceIdentities` for how the found ones are kept.
 *
 * The letter case of a sense suffix is part of the identity: `H2148v` and `H2148V` are two
 * different men. A reference is tried as it is written first; its upper-cased spelling only
 * follows, for a reference written loosely (`h1254a`).
 */
export const getStrongBibleConcordanceCandidates = (
  book: number,
  reference: string | number
): { kind: number; code: string }[] => {
  const match = String(reference)
    .trim()
    .match(/^([HGhg]?)(0*(\d+))([A-Za-z]*)$/u)
  if (!match) return []
  const [, writtenPrefix, writtenNumber, number, writtenSuffix] = match
  const prefix = writtenPrefix ? writtenPrefix.toUpperCase() : book <= 39 ? 'H' : 'G'
  const suffixes = [...new Set([writtenSuffix, writtenSuffix.toUpperCase()])]
  const codes = suffixes.flatMap(suffix => [
    ...new Set([
      `${prefix}${writtenNumber}${suffix}`,
      `${prefix}${number.padStart(4, '0')}${suffix}`,
      `${prefix}${Number(number)}${suffix}`,
    ]),
  ])
  const kinds = writtenSuffix ? [2, 1] : [0, 1]
  return kinds.flatMap(kind => codes.map(code => ({ kind, code })))
}

/**
 * The identities a concordance reference reads, among its candidates that an index holds.
 *
 * A suffixed reference names one sense: the first candidate found. A number without a suffix
 * names every classic and extended Strong of that number the index holds, so that the
 * concordance of `H2895` also lists the words only STEP tags `H2895`. The first one stays the
 * identity the answer names.
 */
export const pickStrongBibleConcordanceIdentities = <Identity>(
  book: number,
  reference: string | number,
  find: (candidate: { kind: number; code: string }) => Identity | undefined
): Identity[] => {
  const candidates = getStrongBibleConcordanceCandidates(book, reference)
  // Only a number without a suffix starts with the classic Strong.
  const namesEveryKind = candidates[0]?.kind === 0
  const found: Identity[] = []
  for (const candidate of candidates) {
    const identity = find(candidate)
    if (identity === undefined || found.includes(identity)) continue
    found.push(identity)
    if (!namesEveryKind) break
  }
  return found
}
