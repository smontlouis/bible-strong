import {
  collectStrongSelectionMorphologies,
  createStrongSelection,
  getStrongSelectionMorphologyCodes,
  getStrongSelectionPayload,
  isSameSelectedStrongReference,
  isStrongTagSelected,
} from '../strongSelection'

describe('strongSelection', () => {
  describe('the Greek article merged with a word', () => {
    const article = { kind: 'strong' as const, code: 'G3588' }
    const god = { kind: 'strong' as const, code: 'G2316' }
    const life = { kind: 'strong' as const, code: 'G2222' }

    it('selects the word, not the article before it', () => {
      expect(createStrongSelection([article, god], 43, 'KJV')?.reference).toBe('2316')
    })

    it('keeps the article as the reference of a tag made only of it', () => {
      expect(createStrongSelection([article], 43, 'KJV')?.reference).toBe('3588')
    })

    it('does not light other tags that only share the article', () => {
      const selection = createStrongSelection([article, god], 43, 'KJV')

      expect(isStrongTagSelected(selection, [article, god], 43)).toBe(true)
      expect(isStrongTagSelected(selection, [god], 43)).toBe(true)
      expect(isStrongTagSelected(selection, [article, life], 43)).toBe(false)
      expect(isStrongTagSelected(selection, [article], 43)).toBe(false)
    })

    it('lights only the article tags when the article alone is selected', () => {
      const selection = createStrongSelection([article], 43, 'KJV')

      expect(isStrongTagSelected(selection, [article], 43)).toBe(true)
      expect(isStrongTagSelected(selection, [article, life], 43)).toBe(false)
    })

    it('leaves aside the Hebrew object marker the same way', () => {
      const objectMarker = { kind: 'strong' as const, code: 'H853' }
      const heavens = { kind: 'strong' as const, code: 'H8064' }
      const earth = { kind: 'strong' as const, code: 'H776' }
      const selection = createStrongSelection([objectMarker, heavens], 1, 'KJV')

      expect(selection?.reference).toBe('8064')
      expect(isStrongTagSelected(selection, [objectMarker, earth], 1)).toBe(false)
    })

    it('reads codes without a language prefix by the book', () => {
      const selection = createStrongSelection([article, god], 43, 'KJV')

      expect(isStrongTagSelected(selection, [{ kind: 'strong', code: '2316' }], 43)).toBe(true)
      expect(isStrongTagSelected(null, [god], 43)).toBe(false)
    })
  })

  describe('isSameSelectedStrongReference', () => {
    it('matches the selected Strong using its normalized reference', () => {
      expect(
        isSameSelectedStrongReference({ book: 40, reference: 'G0025' }, { reference: '25' })
      ).toBe(true)
    })

    it.each([
      [
        { book: 40, reference: '25' },
        { book: 40, reference: '26' },
      ],
      [null, { book: 40, reference: '25' }],
    ])('does not match a different or absent selection', (current, next) => {
      expect(isSameSelectedStrongReference(current, next)).toBe(false)
    })

    it('matches a visibly selected Strong across entry paths using different book values', () => {
      const relationSelection = { book: 40, reference: 'G25' }

      expect(isSameSelectedStrongReference({ book: 43, reference: '25' }, relationSelection)).toBe(
        true
      )
    })
  })

  it('preserves every displayed Strong identity in order', () => {
    expect(
      createStrongSelection(
        [
          { kind: 'dstrong', code: 'H3068G' },
          { kind: 'strong', code: 'H0413' },
          { kind: 'dstrong', code: 'H3068G' },
        ],
        1,
        'BSB'
      )
    ).toEqual({
      book: 1,
      reference: '3068',
      identities: [
        { kind: 'dstrong', code: 'H3068G' },
        { kind: 'strong', code: 'H0413' },
      ],
      version: 'BSB',
    })
  })

  it('keeps the letter case of a sense suffix', () => {
    expect(createStrongSelection([{ kind: 'dstrong', code: 'H2148v' }], 38, 'LSG')).toEqual({
      book: 38,
      reference: '2148',
      identities: [{ kind: 'dstrong', code: 'H2148v' }],
      version: 'LSG',
    })
  })

  it('keeps apart two senses whose suffixes only differ by their letter case', () => {
    expect(
      createStrongSelection(
        [
          { kind: 'dstrong', code: 'H2148V' },
          { kind: 'dstrong', code: 'H2148v' },
        ],
        16,
        'LSG'
      )?.identities
    ).toEqual([
      { kind: 'dstrong', code: 'H2148V' },
      { kind: 'dstrong', code: 'H2148v' },
    ])
  })

  it('normalizes the prefix letter of a Strong code without touching its suffix', () => {
    expect(
      createStrongSelection(
        [
          { kind: 'dstrong', code: 'h2148v' },
          { kind: 'strong', code: 'h0413' },
        ],
        38,
        'LSG'
      )?.identities
    ).toEqual([
      { kind: 'dstrong', code: 'H2148v' },
      { kind: 'strong', code: 'H0413' },
    ])
  })

  it('carries a lower-cased sense suffix and its morphology across the DOM bridge', () => {
    const identity = { kind: 'dstrong' as const, code: 'H2148v' }

    expect(
      getStrongSelectionPayload({
        book: 38,
        identities: [identity],
        version: 'LSG',
        morphologies: [{ identity, codes: ['HNpm'] }],
      })
    ).toEqual({
      book: 38,
      reference: '2148',
      identities: [identity],
      version: 'LSG',
      morphologies: [{ identity, codes: ['HNpm'] }],
    })
  })

  it('adds the testament prefix to legacy numeric Strong codes', () => {
    expect(createStrongSelection([{ kind: 'strong', code: '25' }], 40, 'BHG')).toEqual({
      book: 40,
      reference: '25',
      identities: [{ kind: 'strong', code: 'G25' }],
      version: 'BHG',
    })
  })

  it('associates contextual morphology with each displayed Strong identity', () => {
    const identities = [
      { kind: 'dstrong' as const, code: 'H3068G' },
      { kind: 'strong' as const, code: 'H0413' },
    ]
    const morphologies = collectStrongSelectionMorphologies(identities, [
      {
        identities: [
          { kind: 'strong', code: 'H3068' },
          { kind: 'dstrong', code: 'H3068G' },
        ],
        morphology: 'HNp',
      },
      {
        identities: [{ kind: 'strong', code: 'H0413' }],
        morphology: 'HR',
      },
      {
        identities: [{ kind: 'strong', code: 'H0413' }],
        morphology: 'HR',
      },
    ])

    expect(morphologies).toEqual([
      { identity: { kind: 'dstrong', code: 'H3068G' }, codes: ['HNp'] },
      { identity: { kind: 'strong', code: 'H0413' }, codes: ['HR'] },
    ])
    expect(getStrongSelectionMorphologyCodes(morphologies, identities[1])).toEqual(['HR'])
  })

  it('preserves contextual morphology when creating and validating a selection', () => {
    const payload = {
      book: 1,
      identities: [
        { kind: 'dstrong' as const, code: 'H3068G' },
        { kind: 'strong' as const, code: 'H0413' },
      ],
      version: 'DBY',
      morphologies: [
        {
          identity: { kind: 'dstrong' as const, code: 'H3068G' },
          codes: [' HNp ', 'HNp'],
        },
        {
          identity: { kind: 'strong' as const, code: 'H0413' },
          codes: ['HR'],
        },
      ],
    }

    expect(
      createStrongSelection(payload.identities, payload.book, payload.version, {
        morphologies: payload.morphologies,
      })
    ).toEqual({
      book: 1,
      reference: '3068',
      identities: payload.identities,
      version: 'DBY',
      morphologies: [
        { identity: { kind: 'dstrong', code: 'H3068G' }, codes: ['HNp'] },
        { identity: { kind: 'strong', code: 'H0413' }, codes: ['HR'] },
      ],
    })
    expect(getStrongSelectionPayload(payload)).toEqual({
      book: 1,
      reference: '3068',
      identities: payload.identities,
      version: 'DBY',
      morphologies: [
        { identity: { kind: 'dstrong', code: 'H3068G' }, codes: ['HNp'] },
        { identity: { kind: 'strong', code: 'H0413' }, codes: ['HR'] },
      ],
    })
  })

  it('rejects selections without a valid Strong identity', () => {
    expect(
      createStrongSelection(
        [
          { kind: 'strong', code: '' },
          { kind: 'strong', code: 'word' },
        ],
        1,
        'LSG'
      )
    ).toBeUndefined()
    expect(createStrongSelection([{ kind: 'strong', code: 'H0430' }], 0, 'LSG')).toBeUndefined()
    expect(createStrongSelection([{ kind: 'strong', code: 'H0430' }], 1, '')).toBeUndefined()
  })

  it('validates Strong selection messages crossing the DOM bridge', () => {
    expect(
      getStrongSelectionPayload({
        book: 1,
        reference: 'wrong value from the bridge',
        identities: [
          { kind: 'dstrong', code: 'H3068G' },
          { kind: 'strong', code: 'H0413' },
        ],
        version: 'DBY',
      })
    ).toEqual({
      book: 1,
      reference: '3068',
      identities: [
        { kind: 'dstrong', code: 'H3068G' },
        { kind: 'strong', code: 'H0413' },
      ],
      version: 'DBY',
    })
    expect(
      getStrongSelectionPayload({ book: 1, identities: 'H0430', version: 'LSG' })
    ).toBeUndefined()
    expect(
      getStrongSelectionPayload({
        book: 1,
        identities: [{ kind: 'unknown', code: 'H0430' }],
        version: 'LSG',
      })
    ).toBeUndefined()
  })
})
