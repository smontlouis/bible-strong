import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  getStrongBibleConcordanceCandidates,
  pickStrongBibleConcordanceIdentities,
} from './strongBibleConcordance'

describe('Strong Bible concordance candidates', () => {
  it('tells apart two senses whose suffixes only differ by their letter case', () => {
    const prophet = getStrongBibleConcordanceCandidates(38, 'H2148v')
    const descendantOfPerez = getStrongBibleConcordanceCandidates(16, 'H2148V')

    assert.deepEqual(prophet[0], { kind: 2, code: 'H2148v' })
    assert.deepEqual(descendantOfPerez[0], { kind: 2, code: 'H2148V' })
    assert.equal(
      descendantOfPerez.some(candidate => candidate.code === 'H2148v'),
      false
    )
  })

  it('tries a suffix as it is written before its upper-cased spelling, for each kind', () => {
    assert.deepEqual(getStrongBibleConcordanceCandidates(38, 'H2148v'), [
      { kind: 2, code: 'H2148v' },
      { kind: 2, code: 'H2148V' },
      { kind: 1, code: 'H2148v' },
      { kind: 1, code: 'H2148V' },
    ])
  })

  it('still resolves a loosely written reference as dStrong before eStrong', () => {
    for (const [reference, expected] of [
      ['h1254a', 'H1254A'],
      ['H2148a', 'H2148A'],
    ] as const) {
      const candidates = getStrongBibleConcordanceCandidates(1, reference)
      const upperCased = candidates.filter(candidate => candidate.code === expected)

      assert.deepEqual(upperCased, [
        { kind: 2, code: expected },
        { kind: 1, code: expected },
      ])
      assert.ok(
        candidates.findIndex(candidate => candidate.kind === 2 && candidate.code === expected) <
          candidates.findIndex(candidate => candidate.kind === 1)
      )
    }
  })

  it('normalises the prefix letter and keeps the padded and unpadded numbers', () => {
    assert.deepEqual(getStrongBibleConcordanceCandidates(1, 'h0430G'), [
      { kind: 2, code: 'H0430G' },
      { kind: 2, code: 'H430G' },
      { kind: 1, code: 'H0430G' },
      { kind: 1, code: 'H430G' },
    ])
  })

  it('tries a number without suffix as a classic Strong, then as an extended Strong', () => {
    assert.deepEqual(getStrongBibleConcordanceCandidates(3, '413'), [
      { kind: 0, code: 'H413' },
      { kind: 0, code: 'H0413' },
      { kind: 1, code: 'H413' },
      { kind: 1, code: 'H0413' },
    ])
    assert.deepEqual(getStrongBibleConcordanceCandidates(40, 3056), [
      { kind: 0, code: 'G3056' },
      { kind: 1, code: 'G3056' },
    ])
    assert.deepEqual(getStrongBibleConcordanceCandidates(1, 'h0430'), [
      { kind: 0, code: 'H0430' },
      { kind: 0, code: 'H430' },
      { kind: 1, code: 'H0430' },
      { kind: 1, code: 'H430' },
    ])
  })

  it('rejects a reference that is not a Strong code', () => {
    assert.deepEqual(getStrongBibleConcordanceCandidates(1, 'Zacharie'), [])
  })

  describe('the identities a reference reads', () => {
    // Genesis 1:4 « bon »: the French text tags it H2896, STEP reads it as the verb H2895.
    const index = [
      { id: 1, kind: 0, code: 'H2895' },
      { id: 2, kind: 1, code: 'H2895' },
      { id: 3, kind: 0, code: 'H2896' },
      { id: 4, kind: 2, code: 'H2896A' },
      { id: 5, kind: 1, code: 'H2896a' },
    ]
    const pick = (reference: string) =>
      pickStrongBibleConcordanceIdentities(1, reference, candidate =>
        index.find(row => row.kind === candidate.kind && row.code === candidate.code)
      ).map(row => row.id)

    it('reads the classic and the extended Strong of a number without suffix', () => {
      assert.deepEqual(pick('H2895'), [1, 2])
      assert.deepEqual(pick('2895'), [1, 2])
    })

    it('reads an extended Strong alone when the index holds no classic one', () => {
      assert.deepEqual(
        pickStrongBibleConcordanceIdentities(1, 'H2895', candidate =>
          candidate.kind === 1 && candidate.code === 'H2895' ? 'extended' : undefined
        ),
        ['extended']
      )
    })

    it('reads only the first sense a suffixed reference names', () => {
      assert.deepEqual(pick('H2896A'), [4])
    })

    it('reads nothing for a reference the index does not hold', () => {
      assert.deepEqual(pick('H9999'), [])
    })
  })
})
