/* eslint-disable import/first */

jest.mock('../resourceAvailability', () => ({
  getRegisteredInterlinearAvailability: jest.fn(async () => ({ status: 'missing' })),
  getRegisteredStrongBibleAvailability: jest.fn(async () => ({ status: 'missing' })),
}))

jest.mock('~helpers/biblesDb', () => ({
  getChapterVerses: jest.fn(),
  getVerseText: jest.fn(),
  getBibleVersionMetadata: jest.fn(),
}))

jest.mock('~helpers/firebase', () => ({
  cdnUrl: (path: string) => `https://assets.example/${path}`,
}))

jest.mock('~helpers/strongBibleSidecar', () => ({
  loadStrongBibleChapterSpans: jest.fn(),
  loadReverseInterlinearChapterSpans: jest.fn(),
}))

jest.mock('~helpers/interlinearBibleSidecar', () => ({
  loadInterlinearChapterTokens: jest.fn(),
}))

jest.mock('~helpers/bibleVersions', () => ({
  getBibleVersionCanonId: jest.fn(() => 'protestant-66'),
  getIfVersionNeedsDownload: jest.fn(),
}))

jest.mock('~state/resourcesLanguage', () => ({
  getResourceLanguage: () => 'fr',
}))

import { BibleLoadingError } from '~helpers/bibleErrors'
import { getBibleVersionMetadata, getChapterVerses } from '~helpers/biblesDb'
import { getIfVersionNeedsDownload } from '~helpers/bibleVersions'
import {
  createBibleContentAccess,
  loadBibleContentChapter,
  localBibleChapterAdapter,
} from '../bibleContentAccess'
import type { BibleChapterAdapter } from '../bibleChapterSource'
import { ResourceAccessError } from '../resourceAccessError'

const createDependencies = () => ({
  ...(() => {
    const getChapterVerses = jest.fn()
    const getIfVersionNeedsDownload = jest.fn(async (_version: string) => false)
    const chapterAdapter: jest.Mocked<BibleChapterAdapter> = {
      loadCoverage: jest.fn(),
      loadChapter: jest.fn(async (version: string, book: number, chapter: number) => {
        try {
          const verses = await getChapterVerses(version, book, chapter)
          if (verses.length > 0) return { status: 'available' as const, verses }
          if (await getIfVersionNeedsDownload(version)) {
            return {
              status: 'unavailable' as const,
              reason: 'publication-not-available' as const,
              recoveries: ['acquire-offline-copy' as const],
            }
          }
          return { status: 'unavailable' as const, reason: 'chapter-not-available' as const }
        } catch (error) {
          if (error instanceof BibleLoadingError && error.type === 'BIBLE_NOT_FOUND') {
            return {
              status: 'unavailable' as const,
              reason: 'publication-not-available' as const,
              recoveries: ['acquire-offline-copy' as const],
            }
          }
          const message = String(error)
          if (message.includes('no such table') || message.includes('corrupted')) {
            return {
              status: 'unavailable' as const,
              reason: 'offline-copy-invalid' as const,
              recoveries: ['manage-offline-copies' as const, 'reset-offline-store' as const],
            }
          }
          throw error
        }
      }),
    }
    return {
      getChapterVerses,
      getIfVersionNeedsDownload,
      chapterAdapter,
    }
  })(),
  logError: jest.fn(),
  logWarning: jest.fn(),
})

describe('BibleContentAccess', () => {
  it('preserves canonical text identity on a plain chapter result', async () => {
    const dependencies = createDependencies()
    dependencies.chapterAdapter.loadChapter.mockResolvedValue({
      status: 'available',
      presentation: 'canonical',
      textRevision: 'lsg-text-v1',
      textSha256: '1'.repeat(64),
      verses: [{ Livre: 40, Chapitre: 21, Verset: 1, Texte: 'Ils approchèrent.' }],
    })

    await expect(
      loadBibleContentChapter({ book: 40, chapter: 21, version: 'LSG' }, dependencies)
    ).resolves.toEqual(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          kind: 'plain',
          presentation: 'canonical',
          textRevision: 'lsg-text-v1',
          textSha256: '1'.repeat(64),
        }),
      })
    )
  })

  it('fails explicitly when Strong presentation is requested for an unsupported Bible', async () => {
    const dependencies = createDependencies()

    await expect(
      loadBibleContentChapter(
        { book: 1, chapter: 1, version: 'BFC', strongMode: 'visible' },
        dependencies
      )
    ).resolves.toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ type: 'RESOURCE_UNSUPPORTED' }),
      })
    )
    expect(dependencies.chapterAdapter.loadChapter).not.toHaveBeenCalled()
  })

  it('keeps Strong mode visible and warns in development when revisions differ', async () => {
    const dependencies = createDependencies()
    dependencies.chapterAdapter.loadChapter.mockResolvedValue({
      status: 'available',
      textRevision: 'stale-local-revision',
      textSha256: '0'.repeat(64),
      verses: [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: 'Texte local ancien' }],
    } as Awaited<ReturnType<BibleChapterAdapter['loadChapter']>>)
    const loadStrongBibleChapterSpans = jest.fn().mockResolvedValue({
      spansByVerse: {
        1: [
          {
            ordinal: 0,
            startOffset: 0,
            length: 5,
            identities: [{ kind: 'strong', code: 'H0001' }],
          },
          {
            ordinal: 1,
            startOffset: 999,
            length: 5,
            identities: [{ kind: 'strong', code: 'H0002' }],
          },
        ],
      },
      textRevision: 'lsg-text-v1',
      textSha256: '1'.repeat(64),
    })

    const result = await loadBibleContentChapter(
      { book: 1, chapter: 1, version: 'LSG', strongMode: 'visible' },
      { ...dependencies, loadStrongBibleChapterSpans }
    )

    expect(result).toEqual(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          kind: 'strong',
          verses: [
            expect.objectContaining({
              StrongSpans: [expect.objectContaining({ ordinal: 0 })],
            }),
          ],
        }),
      })
    )
    expect(dependencies.logWarning).toHaveBeenCalledWith(
      '[BibleContentAccess] Recoverable integrity warning: strong-text-revision-mismatch',
      expect.objectContaining({ version: 'LSG', book: 1, chapter: 1 })
    )
    expect(dependencies.logWarning).toHaveBeenCalledWith(
      '[BibleContentAccess] Recoverable integrity warning: invalid-strong-target-spans',
      expect.objectContaining({ spanCount: 1 })
    )
  })

  describe('with an Offline copy older than the Strong index (#750)', () => {
    // 2 Corinthians 10:5 once opened with the words now closing verse 4: the offsets of the index
    // then point inside « raisonnements ».
    const identity = { textRevision: 'lsg-text-v2', textSha256: '2'.repeat(64) }
    const held = 'Nous renversons les raisonnements et toute hauteur qui s’élève'
    const published = 'et toute hauteur qui s’élève'
    const spans = {
      spansByVerse: {
        5: [
          {
            ordinal: 3,
            startOffset: 23,
            length: 5,
            identities: [{ kind: 'strong' as const, code: 'G1869' }],
          },
        ],
      },
      ...identity,
    }
    const verse = (Texte: string) => ({ Livre: 47, Chapitre: 10, Verset: 5, Texte })
    const loadWith = async (
      base: Awaited<ReturnType<BibleChapterAdapter['loadChapter']>> | Error
    ) => {
      const dependencies = createDependencies()
      dependencies.chapterAdapter.loadChapter = jest
        .fn()
        .mockResolvedValue({ status: 'available', verses: [verse(held)] })
      const result = await loadBibleContentChapter(
        { book: 47, chapter: 10, version: 'LSG', strongMode: 'visible' },
        {
          ...dependencies,
          loadStrongBibleChapterSpans: async () => spans,
          loadStrongBaseChapter: async () => {
            if (base instanceof Error) throw base
            return base
          },
        }
      )
      if (!result.success) throw new Error('chapter expected')
      return result.data as { textRevision?: string; verses: { Texte: string }[] }
    }

    it('lays the spans on the text they were built for, read online', async () => {
      const data = await loadWith({ status: 'available', verses: [verse(published)], ...identity })
      expect(data.textRevision).toBe('lsg-text-v2')
      const { Texte } = data.verses[0]!
      expect(Texte).toBe(published)
      expect(Texte.slice(23, 28)).toBe('élève')
    })

    it.each([
      ['cannot be read', new Error('offline')],
      [
        'is another text too',
        { status: 'available' as const, verses: [verse(published)], textRevision: 'lsg-text-v3' },
      ],
    ])('keeps the text held when the one online %s', async (_, base) => {
      const data = await loadWith(base)
      expect(data.verses[0]!.Texte).toBe(held)
    })
  })

  it('classifies a missing canonical chapter in an installed Bible as an invalid copy', async () => {
    ;(getChapterVerses as jest.MockedFunction<typeof getChapterVerses>).mockResolvedValue([])
    ;(
      getIfVersionNeedsDownload as jest.MockedFunction<typeof getIfVersionNeedsDownload>
    ).mockResolvedValue(false)

    await expect(localBibleChapterAdapter.loadChapter('LSG', 1, 1)).resolves.toEqual({
      status: 'unavailable',
      reason: 'offline-copy-invalid',
      recoveries: ['manage-offline-copies', 'reset-offline-store'],
    })
  })

  it.each([
    [0, 'legacy-sidecars'],
    [3, 'legacy-sidecars'],
    [4, 'canonical'],
    [5, 'canonical'],
  ] as const)(
    'presents a chapter installed from schema %i as %s',
    async (schemaVersion, presentation) => {
      const verses = [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: 'Au commencement' }]
      ;(getChapterVerses as jest.MockedFunction<typeof getChapterVerses>).mockResolvedValue(verses)
      ;(
        getBibleVersionMetadata as jest.MockedFunction<typeof getBibleVersionMetadata>
      ).mockResolvedValue({ version: 'NBS', installedAt: 1, verseCount: 1, schemaVersion })

      await expect(localBibleChapterAdapter.loadChapter('NBS', 1, 1)).resolves.toEqual({
        status: 'available',
        verses,
        presentation,
      })
    }
  )

  it('keeps a chapter outside the declared canon as a genuine domain absence', async () => {
    ;(getChapterVerses as jest.MockedFunction<typeof getChapterVerses>).mockResolvedValue([])
    ;(
      getIfVersionNeedsDownload as jest.MockedFunction<typeof getIfVersionNeedsDownload>
    ).mockResolvedValue(false)

    await expect(localBibleChapterAdapter.loadChapter('LSG', 1, 999)).resolves.toEqual({
      status: 'unavailable',
      reason: 'chapter-not-available',
    })
  })

  it('loads regular Bible chapters from regular chapter verses', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockResolvedValue([
      { Livre: 1, Chapitre: 1, Verset: 1, Texte: 'In the beginning' },
    ])

    await expect(
      loadBibleContentChapter({ book: 1, chapter: 1, version: 'LSG' }, dependencies)
    ).resolves.toEqual(
      expect.objectContaining({
        success: true,
        data: {
          kind: 'plain',
          presentation: 'canonical',
          verses: [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: 'In the beginning' }],
        },
      })
    )

    expect(dependencies.chapterAdapter.loadChapter).toHaveBeenCalledWith('LSG', 1, 1)
  })

  it('keeps BHG as a normal original-language Bible when interlinear mode is hidden', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockResolvedValue([
      { Livre: 1, Chapitre: 1, Verset: 1, Texte: 'בְּרֵאשִׁית' },
    ])
    const loadInterlinearChapterTokens = jest.fn()

    await expect(
      loadBibleContentChapter(
        { book: 1, chapter: 1, version: 'BHG', interlinearMode: 'hidden' },
        { ...dependencies, loadInterlinearChapterTokens }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        success: true,
        data: {
          kind: 'plain',
          presentation: 'legacy-sidecars',
          verses: [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: 'בְּרֵאשִׁית' }],
        },
      })
    )
    expect(loadInterlinearChapterTokens).not.toHaveBeenCalled()
  })

  it('overlays the localized interlinear index without replacing canonical BHG text', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockResolvedValue([
      { Livre: 1, Chapitre: 1, Verset: 1, Texte: 'בְּרֵאשִׁית' },
    ])
    const tokens = [
      {
        ordinal: 0,
        startOffset: 0,
        length: 8,
        segments: [],
      },
    ]
    const loadInterlinearChapterTokens = jest.fn().mockResolvedValue({
      1: [
        ...tokens,
        {
          ordinal: 1,
          startOffset: 999,
          length: 1,
          segments: [],
        },
        {
          ordinal: 2,
          startOffset: 1,
          length: 2,
          segments: [],
        },
      ],
      999: [{ ordinal: 0, startOffset: 0, length: 1, segments: [] }],
    })

    await expect(
      loadBibleContentChapter(
        {
          book: 1,
          chapter: 1,
          version: 'BHG',
          interlinearMode: 'visible',
          interlinearLocale: 'en',
        },
        { ...dependencies, loadInterlinearChapterTokens }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        success: true,
        data: {
          kind: 'interlinear',
          presentation: 'legacy-sidecars',
          verses: [
            expect.objectContaining({
              Texte: 'בְּרֵאשִׁית',
              InterlinearTokens: tokens,
            }),
          ],
        },
      })
    )
    expect(loadInterlinearChapterTokens).toHaveBeenCalledWith('BHG', 'en', 1, 1)
    expect(dependencies.logWarning).toHaveBeenCalledWith(
      '[BibleContentAccess] Recoverable integrity warning: invalid-interlinear-token-offsets',
      expect.objectContaining({ tokenCount: 3 })
    )
  })

  it('fails the requested BHG interlinear mode when its index cannot be loaded', async () => {
    const dependencies = createDependencies()
    const verses = [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: 'בְּרֵאשִׁית' }]
    dependencies.getChapterVerses.mockResolvedValue(verses)
    const loadInterlinearChapterTokens = jest.fn().mockRejectedValue(new Error('missing'))

    await expect(
      loadBibleContentChapter(
        {
          book: 1,
          chapter: 1,
          version: 'BHG',
          interlinearMode: 'visible',
          interlinearLocale: 'fr',
        },
        { ...dependencies, loadInterlinearChapterTokens }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ type: 'UNKNOWN_ERROR' }),
      })
    )
    expect(dependencies.logError).toHaveBeenCalled()
    expect(loadInterlinearChapterTokens).toHaveBeenCalledTimes(1)
  })

  it('does not switch gloss locale after the selected index fails', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockResolvedValue([
      { Livre: 1, Chapitre: 1, Verset: 1, Texte: 'בְּרֵאשִׁית' },
    ])
    const loadInterlinearChapterTokens = jest
      .fn()
      .mockRejectedValue(new Error('French index missing'))

    const result = await loadBibleContentChapter(
      {
        book: 1,
        chapter: 1,
        version: 'BHG',
        interlinearMode: 'interlinear',
        interlinearLocale: 'fr',
        interlinearLocaleAutomatic: true,
      },
      { ...dependencies, loadInterlinearChapterTokens }
    )

    expect(result).toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ type: 'UNKNOWN_ERROR' }),
      })
    )
    expect(loadInterlinearChapterTokens).toHaveBeenCalledTimes(1)
    expect(loadInterlinearChapterTokens).toHaveBeenCalledWith('BHG', 'fr', 1, 1)
  })

  it('selects another locale before loading when automatic mode declares the preferred one missing', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockResolvedValue([
      { Livre: 1, Chapitre: 1, Verset: 1, Texte: 'בְּרֵאשִׁית' },
    ])
    const getInterlinearAvailability = jest
      .fn()
      .mockResolvedValueOnce({ status: 'missing' })
      .mockResolvedValueOnce({ status: 'available', locale: 'en', textRevision: 'bhg-v1' })
    const loadInterlinearChapterTokens = jest.fn().mockResolvedValue({
      1: [{ ordinal: 0, startOffset: 0, length: 1, segments: [] }],
    })

    const result = await loadBibleContentChapter(
      {
        book: 1,
        chapter: 1,
        version: 'BHG',
        interlinearMode: 'interlinear',
        interlinearLocale: 'fr',
        interlinearLocaleAutomatic: true,
      },
      { ...dependencies, getInterlinearAvailability, loadInterlinearChapterTokens }
    )

    expect(result).toEqual(expect.objectContaining({ success: true }))
    expect(getInterlinearAvailability).toHaveBeenNthCalledWith(1, 'fr')
    expect(getInterlinearAvailability).toHaveBeenNthCalledWith(2, 'en')
    expect(loadInterlinearChapterTokens).toHaveBeenCalledWith('BHG', 'en', 1, 1)
  })

  it('does not switch locale for a language-neutral display mode after a load failure', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockResolvedValue([
      { Livre: 1, Chapitre: 1, Verset: 1, Texte: 'בְּרֵאשִׁית' },
    ])
    const loadInterlinearChapterTokens = jest
      .fn()
      .mockRejectedValueOnce(new Error('French index missing'))
      .mockResolvedValueOnce({ 1: [] })

    const result = await loadBibleContentChapter(
      {
        book: 1,
        chapter: 1,
        version: 'BHG',
        interlinearMode: 'strong',
        interlinearLocale: 'fr',
      },
      { ...dependencies, loadInterlinearChapterTokens }
    )

    expect(result).toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ type: 'UNKNOWN_ERROR' }),
      })
    )
    expect(loadInterlinearChapterTokens).toHaveBeenCalledTimes(1)
    expect(loadInterlinearChapterTokens).toHaveBeenCalledWith('BHG', 'fr', 1, 1)
  })

  it('enriches a Strong group with aligned disambiguated identities when BHG is installed', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockResolvedValue([
      { Livre: 3, Chapitre: 1, Verset: 1, Texte: 'Then the LORD' },
    ])
    const loadStrongBibleChapterSpans = jest.fn().mockResolvedValue({
      1: [
        {
          ordinal: 0,
          startOffset: 0,
          length: 13,
          stepTokenIds: [37329, 37332],
          identities: [
            { kind: 'strong', code: 'H3068' },
            { kind: 'strong', code: 'H413' },
          ],
        },
      ],
    })
    const loadInterlinearChapterTokens = jest.fn().mockResolvedValue({
      1: [
        {
          id: 37329,
          ordinal: 0,
          startOffset: 0,
          length: 4,
          segments: [
            {
              ordinal: 0,
              startOffset: 0,
              length: 4,
              transliteration: '',
              lemma: '',
              morphology: 'HR',
              gloss: '',
              identities: [{ kind: 'strong', code: 'H0413' }],
            },
          ],
        },
        {
          id: 37332,
          ordinal: 1,
          startOffset: 5,
          length: 4,
          segments: [
            {
              ordinal: 0,
              startOffset: 0,
              length: 4,
              transliteration: '',
              lemma: '',
              morphology: 'HNp',
              gloss: '',
              identities: [
                { kind: 'strong', code: 'H3068' },
                { kind: 'dstrong', code: 'H3068G' },
              ],
            },
          ],
        },
      ],
    })

    const result = await loadBibleContentChapter(
      { book: 3, chapter: 1, version: 'BSB', strongMode: 'visible' },
      { ...dependencies, loadStrongBibleChapterSpans, loadInterlinearChapterTokens }
    )

    expect(result).toEqual(
      expect.objectContaining({
        success: true,
        data: {
          kind: 'strong',
          presentation: 'canonical',
          verses: [
            expect.objectContaining({
              StrongSpans: [
                expect.objectContaining({
                  identities: [
                    { kind: 'dstrong', code: 'H3068G' },
                    { kind: 'strong', code: 'H0413' },
                  ],
                  morphologies: [
                    {
                      identity: { kind: 'dstrong', code: 'H3068G' },
                      codes: ['HNp'],
                    },
                    {
                      identity: { kind: 'strong', code: 'H0413' },
                      codes: ['HR'],
                    },
                  ],
                }),
              ],
            }),
          ],
        },
      })
    )
  })

  describe('Strong transliteration mode', () => {
    const createTransliterationDependencies = () => {
      const dependencies = createDependencies()
      dependencies.getChapterVerses.mockResolvedValue([
        { Livre: 43, Chapitre: 3, Verset: 16, Texte: 'For God so loved' },
      ])
      const loadStrongBibleChapterSpans = jest.fn().mockResolvedValue({
        16: [
          {
            ordinal: 0,
            startOffset: 4,
            length: 3,
            stepTokenIds: [10, 11],
            identities: [{ kind: 'strong', code: 'G2316' }],
          },
          {
            ordinal: 1,
            startOffset: 11,
            length: 5,
            identities: [{ kind: 'strong', code: 'G25' }],
          },
        ],
      })
      const segment = (transliteration: string, code: string) => ({
        ordinal: 0,
        startOffset: 0,
        length: 4,
        transliteration,
        lemma: '',
        morphology: '',
        gloss: '',
        identities: [{ kind: 'strong', code }],
      })
      const loadInterlinearChapterTokens = jest.fn().mockResolvedValue({
        16: [
          {
            id: 10,
            ordinal: 0,
            startOffset: 0,
            length: 2,
            // Two segments of one written word are read as one word.
            segments: [segment('ha.', 'H9009'), segment('sha.Ma.yim', 'H8064')],
          },
          {
            id: 11,
            ordinal: 1,
            startOffset: 3,
            length: 4,
            segments: [segment('theos', 'G2316')],
          },
        ],
      })
      return { ...dependencies, loadStrongBibleChapterSpans, loadInterlinearChapterTokens }
    }

    it('gives each Strong span the transliteration of its aligned original words', async () => {
      const dependencies = createTransliterationDependencies()

      const result = await loadBibleContentChapter(
        { book: 43, chapter: 3, version: 'BSB', strongMode: 'transliteration' },
        dependencies
      )

      expect(result.success).toBe(true)
      if (!result.success) return
      expect(result.data.kind).toBe('strong')
      const [aligned, unaligned] = result.data.verses[0]?.StrongSpans ?? []
      expect(aligned?.transliteration).toBe('ha.sha.Ma.yim · theos')
      // Without an aligned word the span keeps only its code.
      expect(unaligned?.transliteration).toBeUndefined()
      expect(unaligned?.identities).toEqual([{ kind: 'strong', code: 'G25' }])
    })

    it('leaves the Strong numbers mode without transliterations', async () => {
      const dependencies = createTransliterationDependencies()

      const result = await loadBibleContentChapter(
        { book: 43, chapter: 3, version: 'BSB', strongMode: 'visible' },
        dependencies
      )

      expect(result.success).toBe(true)
      if (!result.success) return
      expect(
        result.data.verses[0]?.StrongSpans?.some(span => span.transliteration !== undefined)
      ).toBe(false)
    })

    it('fails the chapter when the original words cannot be read', async () => {
      const dependencies = createTransliterationDependencies()
      dependencies.loadInterlinearChapterTokens.mockRejectedValue(new Error('offline'))

      const result = await loadBibleContentChapter(
        { book: 43, chapter: 3, version: 'BSB', strongMode: 'transliteration' },
        dependencies
      )

      expect(result.success).toBe(false)
    })

    it('reads the original words of the chapter only when none is missing', async () => {
      const dependencies = createTransliterationDependencies()

      await loadBibleContentChapter(
        { book: 43, chapter: 3, version: 'BSB', strongMode: 'transliteration' },
        dependencies
      )

      expect(dependencies.loadInterlinearChapterTokens).toHaveBeenCalledTimes(1)
      expect(dependencies.loadInterlinearChapterTokens).toHaveBeenCalledWith('BHG', 'fr', 43, 3)
    })
  })

  // LSG numbers verses and chapters as the Hebrew does (2 Ch 2:1 LSG = 2 Ch 2:2 BHG, Gn 32:1
  // LSG = Gn 31:55 BHG, Joel 4 LSG = Joel 3 BHG): a span names its tokens by id, not by verse.
  describe('original words of a Bible numbered otherwise than BHG', () => {
    const segment = (transliteration: string, code: string, morphology = '') => ({
      ordinal: 0,
      startOffset: 0,
      length: 4,
      transliteration,
      lemma: '',
      morphology,
      gloss: '',
      identities: [{ kind: 'strong' as const, code }],
    })
    const token = (id: number, transliteration: string, code: string, morphology = '') => ({
      id,
      ordinal: 0,
      startOffset: 0,
      length: 4,
      segments: [segment(transliteration, code, morphology)],
    })
    const createShiftedDependencies = (
      tokensByChapter: Record<number, Record<number, ReturnType<typeof token>[]>>
    ) => {
      const dependencies = createDependencies()
      dependencies.getChapterVerses.mockResolvedValue([
        { Livre: 1, Chapitre: 32, Verset: 1, Texte: 'Jacob poursuivit' },
        { Livre: 1, Chapitre: 32, Verset: 2, Texte: 'Jacob dit' },
      ])
      const loadStrongBibleChapterSpans = jest.fn().mockResolvedValue({
        1: [
          {
            ordinal: 0,
            startOffset: 0,
            length: 5,
            stepTokenIds: [100],
            identities: [{ kind: 'strong', code: 'H3290' }],
          },
        ],
        2: [
          {
            ordinal: 0,
            startOffset: 0,
            length: 5,
            stepTokenIds: [200],
            identities: [{ kind: 'strong', code: 'H559' }],
          },
        ],
      })
      const loadInterlinearChapterTokens = jest.fn(
        async (_version: 'BHG', _locale: string, _book: number, chapter: number) => {
          const tokens = tokensByChapter[chapter]
          if (!tokens) throw new ResourceAccessError('NOT_FOUND')
          return tokens
        }
      )
      return { ...dependencies, loadStrongBibleChapterSpans, loadInterlinearChapterTokens }
    }
    const transliterations = (
      result: Awaited<ReturnType<typeof loadBibleContentChapter>>
    ): (string | undefined)[] =>
      result.success
        ? result.data.verses.flatMap(
            verse => verse.StrongSpans?.map(span => span.transliteration) ?? []
          )
        : []

    it('finds the original words in another verse of the chapter', async () => {
      const dependencies = createShiftedDependencies({
        32: { 2: [token(100, "ya'a.Qov", 'H3290')], 3: [token(200, 'va.Yo.mer', 'H559')] },
      })

      const result = await loadBibleContentChapter(
        { book: 1, chapter: 32, version: 'LSG', strongMode: 'transliteration' },
        dependencies
      )

      expect(transliterations(result)).toEqual(["ya'a.Qov", 'va.Yo.mer'])
      expect(dependencies.loadInterlinearChapterTokens).toHaveBeenCalledTimes(1)
    })

    it('completes the chapter with the original words of the chapter next to it', async () => {
      const dependencies = createShiftedDependencies({
        31: { 55: [token(100, "ya'a.Qov", 'H3290')] },
        32: { 1: [token(200, 'va.Yo.mer', 'H559')] },
        33: { 1: [] },
      })

      const result = await loadBibleContentChapter(
        { book: 1, chapter: 32, version: 'LSG', strongMode: 'transliteration' },
        dependencies
      )

      expect(transliterations(result)).toEqual(["ya'a.Qov", 'va.Yo.mer'])
      expect(
        dependencies.loadInterlinearChapterTokens.mock.calls.map(([, , , chapter]) => chapter)
      ).toEqual([32, 31, 33])
    })

    it('reads a chapter BHG does not number from the chapter next to it', async () => {
      const dependencies = createShiftedDependencies({
        31: { 1: [token(100, "ya'a.Qov", 'H3290'), token(200, 'va.Yo.mer', 'H559')] },
      })

      const result = await loadBibleContentChapter(
        { book: 1, chapter: 32, version: 'LSG', strongMode: 'transliteration' },
        dependencies
      )

      expect(result.success).toBe(true)
      expect(transliterations(result)).toEqual(["ya'a.Qov", 'va.Yo.mer'])
    })

    it('keeps the code of a span whose original word no chapter holds', async () => {
      const dependencies = createShiftedDependencies({
        32: { 1: [token(200, 'va.Yo.mer', 'H559')] },
      })

      const result = await loadBibleContentChapter(
        { book: 1, chapter: 32, version: 'LSG', strongMode: 'transliteration' },
        dependencies
      )

      expect(result.success).toBe(true)
      expect(transliterations(result)).toEqual([undefined, 'va.Yo.mer'])
    })

    it('still fails the transliterations when the chapter cannot be read', async () => {
      const dependencies = createShiftedDependencies({})
      dependencies.loadInterlinearChapterTokens.mockRejectedValue(
        new ResourceAccessError('NETWORK_OFFLINE')
      )

      const result = await loadBibleContentChapter(
        { book: 1, chapter: 32, version: 'LSG', strongMode: 'transliteration' },
        dependencies
      )

      expect(result.success).toBe(false)
      expect(dependencies.loadInterlinearChapterTokens).toHaveBeenCalledTimes(1)
    })

    it('brings the BHG morphology of the Strong numbers mode from another verse', async () => {
      const dependencies = createShiftedDependencies({
        31: { 55: [token(100, "ya'a.Qov", 'H3290', 'HNpm')] },
        32: { 3: [token(200, 'va.Yo.mer', 'H559', 'HVqw3ms')] },
      })

      const result = await loadBibleContentChapter(
        { book: 1, chapter: 32, version: 'LSG', strongMode: 'visible' },
        dependencies
      )

      expect(result.success).toBe(true)
      if (!result.success) return
      expect(
        result.data.verses.map(verse => verse.StrongSpans?.[0]?.morphologies?.[0]?.codes)
      ).toEqual([['HNpm'], ['HVqw3ms']])
      expect(transliterations(result)).toEqual([undefined, undefined])
    })
  })

  it('overlays a Strong Bible with the aligned original text in reverse interlinear mode', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockImplementation(async version =>
      version === 'BHG'
        ? [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: 'בְּרֵאשִׁית בָּרָא' }]
        : [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: 'Au commencement' }]
    )
    const loadReverseInterlinearChapterSpans = jest.fn().mockResolvedValue({
      1: [
        {
          ordinal: 0,
          startOffset: 3,
          length: 12,
          identities: [
            { kind: 'strong', code: 'H7225' },
            { kind: 'strong', code: 'H1254' },
          ],
          stepTokenIds: [1, 2],
        },
      ],
    })
    const loadInterlinearChapterTokens = jest.fn().mockResolvedValue({
      1: [
        {
          id: 1,
          ordinal: 0,
          startOffset: 0,
          length: 11,
          segments: [
            {
              ordinal: 0,
              startOffset: 0,
              length: 11,
              transliteration: 'be.re.Shit',
              lemma: 'רֵאשִׁית',
              morphology: 'HNcfsa',
              gloss: 'commencement',
              identities: [{ kind: 'strong', code: 'H7225' }],
            },
          ],
        },
        {
          id: 2,
          ordinal: 1,
          startOffset: 12,
          length: 5,
          segments: [
            {
              ordinal: 0,
              startOffset: 0,
              length: 5,
              transliteration: "ba.Ra'",
              lemma: 'בָּרָא',
              morphology: 'HVqp3ms',
              gloss: 'créer',
              identities: [{ kind: 'strong', code: 'H1254' }],
            },
          ],
        },
      ],
    })
    await expect(
      loadBibleContentChapter(
        {
          book: 1,
          chapter: 1,
          version: 'LSG',
          strongMode: 'reverse-interlinear',
          interlinearLocale: 'fr',
        },
        {
          ...dependencies,
          loadReverseInterlinearChapterSpans,
          loadInterlinearChapterTokens,
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        success: true,
        data: {
          kind: 'reverse-interlinear',
          presentation: 'canonical',
          verses: [
            expect.objectContaining({
              Texte: 'Au commencement',
              ReverseInterlinearSpans: [
                expect.objectContaining({
                  sourceTokens: [
                    expect.objectContaining({ surface: 'בְּרֵאשִׁית' }),
                    expect.objectContaining({
                      segments: [expect.objectContaining({ morphology: 'HVqp3ms' })],
                    }),
                  ],
                }),
              ],
            }),
          ],
        },
      })
    )

    expect(loadReverseInterlinearChapterSpans).toHaveBeenCalledWith('LSG', 1, 1)
    expect(loadInterlinearChapterTokens).toHaveBeenCalledWith('BHG', 'fr', 1, 1)
  })

  it('resolves reverse-interlinear token ids across shifted Psalm verse numbers', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockImplementation(async version =>
      version === 'BHG'
        ? [{ Livre: 19, Chapitre: 5, Verset: 0, Texte: 'לַמְנַצֵּחַ' }]
        : [{ Livre: 19, Chapitre: 5, Verset: 1, Texte: 'Au chef de musique' }]
    )
    const loadReverseInterlinearChapterSpans = jest.fn().mockResolvedValue({
      1: [
        {
          ordinal: 0,
          startOffset: 0,
          length: 18,
          identities: [{ kind: 'strong', code: 'H5329' }],
          stepTokenIds: [195899],
        },
      ],
    })
    const loadInterlinearChapterTokens = jest.fn().mockResolvedValue({
      0: [
        {
          id: 195899,
          ordinal: 0,
          startOffset: 0,
          length: 11,
          segments: [
            {
              ordinal: 0,
              startOffset: 0,
              length: 11,
              transliteration: 'lamnatseach',
              lemma: 'נָצַח',
              morphology: 'HVpc',
              gloss: 'chef de musique',
              identities: [{ kind: 'strong', code: 'H5329' }],
            },
          ],
        },
      ],
    })

    const result = await loadBibleContentChapter(
      {
        book: 19,
        chapter: 5,
        version: 'DBR',
        strongMode: 'reverse-interlinear',
        interlinearLocale: 'fr',
      },
      {
        ...dependencies,
        loadReverseInterlinearChapterSpans,
        loadInterlinearChapterTokens,
      }
    )

    expect(result).toEqual(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          kind: 'reverse-interlinear',
          verses: [
            expect.objectContaining({
              ReverseInterlinearSpans: [
                expect.objectContaining({
                  sourceTokens: [expect.objectContaining({ id: 195899 })],
                }),
              ],
            }),
          ],
        }),
      })
    )
  })

  it('reconstructs missing Psalm STEP links and warns without hiding the chapter', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockImplementation(async version =>
      version === 'BHG'
        ? [{ Livre: 19, Chapitre: 8, Verset: 0, Texte: 'על' }]
        : [{ Livre: 19, Chapitre: 8, Verset: 1, Texte: 'Sur xyz' }]
    )
    const loadReverseInterlinearChapterSpans = jest.fn().mockResolvedValue({
      1: [
        {
          ordinal: 0,
          startOffset: 0,
          length: 3,
          identities: [{ kind: 'strong', code: 'H5921' }],
        },
        {
          ordinal: 1,
          startOffset: 4,
          length: 3,
          identities: [{ kind: 'strong', code: 'H9999' }],
        },
      ],
    })
    const loadInterlinearChapterTokens = jest.fn().mockResolvedValue({
      0: [
        {
          id: 196237,
          ordinal: 0,
          startOffset: 0,
          length: 2,
          segments: [
            {
              ordinal: 0,
              startOffset: 0,
              length: 2,
              transliteration: 'al',
              lemma: 'על',
              morphology: 'HR',
              gloss: 'sur',
              identities: [{ kind: 'strong', code: 'H5921' }],
            },
          ],
        },
      ],
    })

    const result = await loadBibleContentChapter(
      {
        book: 19,
        chapter: 8,
        version: 'DBR',
        strongMode: 'reverse-interlinear',
        interlinearLocale: 'fr',
      },
      {
        ...dependencies,
        loadReverseInterlinearChapterSpans,
        loadInterlinearChapterTokens,
      }
    )

    expect(result).toEqual(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          kind: 'reverse-interlinear',
          verses: [
            expect.objectContaining({
              ReverseInterlinearSpans: [
                expect.objectContaining({
                  sourceTokens: [expect.objectContaining({ id: 196237, surface: 'על' })],
                }),
                expect.objectContaining({ sourceTokens: [] }),
              ],
            }),
          ],
        }),
      })
    )
    expect(dependencies.logWarning).toHaveBeenCalledWith(
      '[BibleContentAccess] Recoverable integrity warning: reverse-interlinear-reconciliation',
      expect.objectContaining({
        inferredAssociationCount: 1,
        unresolvedStrongReferences: ['1:1:9999'],
      })
    )
  })

  describe('reverse interlinear of a Bible numbered otherwise than BHG', () => {
    const sourceToken = (id: number, startOffset: number, length: number, code: string) => ({
      id,
      ordinal: startOffset,
      startOffset,
      length,
      segments: [
        {
          ordinal: 0,
          startOffset: 0,
          length,
          transliteration: '',
          lemma: '',
          morphology: '',
          gloss: '',
          identities: [{ kind: 'strong' as const, code }],
        },
      ],
    })
    const targetSpan = (ordinal: number, stepTokenIds: number[] | undefined, codes: string[]) => ({
      ordinal,
      startOffset: ordinal * 6,
      length: 5,
      identities: codes.map(code => ({ kind: 'strong', code })),
      ...(stepTokenIds ? { stepTokenIds } : {}),
    })
    // Gn 32:1 LSG is Gn 31:55 BHG; Gn 32:2 LSG is Gn 32:1 BHG.
    const createShiftedReverseDependencies = ({
      bhgVerses,
      tokensByChapter,
      spansByVerse,
    }: {
      bhgVerses: Record<number, { Verset: number; Texte: string }[]>
      tokensByChapter: Record<number, Record<number, ReturnType<typeof sourceToken>[]>>
      spansByVerse: Record<number, ReturnType<typeof targetSpan>[]>
    }) => {
      const dependencies = createDependencies()
      dependencies.getChapterVerses.mockImplementation(
        async (version: string, book: number, chapter: number) =>
          version === 'BHG'
            ? (bhgVerses[chapter] ?? []).map(verse => ({
                Livre: book,
                Chapitre: chapter,
                ...verse,
              }))
            : [
                { Livre: 1, Chapitre: 32, Verset: 1, Texte: 'Jacob alla' },
                { Livre: 1, Chapitre: 32, Verset: 2, Texte: 'Jacob dit aussi' },
              ]
      )
      const loadInterlinearChapterTokens = jest.fn(
        async (_version: 'BHG', _locale: string, _book: number, chapter: number) => {
          const tokens = tokensByChapter[chapter]
          if (!tokens) throw new ResourceAccessError('NOT_FOUND')
          return tokens
        }
      )
      return {
        ...dependencies,
        loadReverseInterlinearChapterSpans: jest.fn().mockResolvedValue(spansByVerse),
        loadInterlinearChapterTokens,
      }
    }
    const loadShiftedChapter = (
      dependencies: ReturnType<typeof createShiftedReverseDependencies>
    ) =>
      loadBibleContentChapter(
        {
          book: 1,
          chapter: 32,
          version: 'LSG',
          strongMode: 'reverse-interlinear',
          interlinearLocale: 'fr',
        },
        dependencies
      )
    const sourceWords = (result: Awaited<ReturnType<typeof loadBibleContentChapter>>) =>
      result.success
        ? result.data.verses.map(
            verse =>
              verse.ReverseInterlinearSpans?.map(span =>
                span.sourceTokens.map(token => `${token.id}:${token.surface}`)
              ) ?? []
          )
        : undefined

    it('cuts a word named in the chapter before out of that chapter text', async () => {
      const dependencies = createShiftedReverseDependencies({
        bhgVerses: {
          31: [{ Verset: 55, Texte: 'yaaqov halakh' }],
          32: [{ Verset: 1, Texte: 'vayomer' }],
          33: [{ Verset: 1, Texte: 'vayissa' }],
        },
        tokensByChapter: {
          31: { 55: [sourceToken(100, 0, 6, 'H3290'), sourceToken(101, 7, 6, 'H1980')] },
          32: { 1: [sourceToken(200, 0, 7, 'H559')] },
          33: { 1: [sourceToken(300, 0, 7, 'H5375')] },
        },
        spansByVerse: {
          1: [targetSpan(0, [100], ['H3290'])],
          2: [targetSpan(0, [200], ['H559']), targetSpan(1, undefined, ['H1980'])],
        },
      })

      const result = await loadShiftedChapter(dependencies)

      expect(sourceWords(result)).toEqual([[['100:yaaqov']], [['200:vayomer'], []]])
      expect(
        dependencies.loadInterlinearChapterTokens.mock.calls.map(([, , , chapter]) => chapter)
      ).toEqual([32, 31, 33])
      expect(dependencies.getChapterVerses).toHaveBeenCalledWith('BHG', 1, 31)
      // A word of the neighbour no span names is never paired by inference.
      expect(dependencies.logWarning).toHaveBeenCalledWith(
        '[BibleContentAccess] Recoverable integrity warning: reverse-interlinear-reconciliation',
        expect.objectContaining({
          missingExplicitTokenIds: [],
          inferredAssociationCount: 0,
          unresolvedStrongReferences: ['2:1:1980'],
        })
      )
    })

    it('keeps the BHG word order across the chapter boundary', async () => {
      const dependencies = createShiftedReverseDependencies({
        bhgVerses: {
          31: [{ Verset: 55, Texte: 'yaaqov' }],
          32: [{ Verset: 1, Texte: 'vayomer' }],
        },
        tokensByChapter: {
          31: { 55: [sourceToken(100, 0, 6, 'H3290')] },
          32: { 1: [sourceToken(200, 0, 7, 'H559')] },
        },
        spansByVerse: {
          1: [targetSpan(0, [200, 100], ['H559', 'H3290'])],
        },
      })

      const result = await loadShiftedChapter(dependencies)

      expect(sourceWords(result)).toEqual([[['100:yaaqov', '200:vayomer']], []])
    })

    it('reads a chapter BHG does not number from the chapter next to it', async () => {
      const dependencies = createShiftedReverseDependencies({
        bhgVerses: { 31: [{ Verset: 55, Texte: 'yaaqov vayomer' }] },
        tokensByChapter: {
          31: { 55: [sourceToken(100, 0, 6, 'H3290'), sourceToken(200, 7, 7, 'H559')] },
        },
        spansByVerse: {
          1: [targetSpan(0, [100], ['H3290'])],
          2: [targetSpan(0, [200], ['H559'])],
        },
      })

      const result = await loadShiftedChapter(dependencies)

      expect(result.success).toBe(true)
      expect(sourceWords(result)).toEqual([[['100:yaaqov']], [['200:vayomer']]])
    })

    it('reads no neighbour when the chapter holds every named word', async () => {
      const dependencies = createShiftedReverseDependencies({
        bhgVerses: { 32: [{ Verset: 1, Texte: 'yaaqov vayomer' }] },
        tokensByChapter: {
          32: { 1: [sourceToken(100, 0, 6, 'H3290'), sourceToken(200, 7, 7, 'H559')] },
        },
        spansByVerse: {
          1: [targetSpan(0, [100], ['H3290'])],
          2: [targetSpan(0, [200], ['H559'])],
        },
      })

      const result = await loadShiftedChapter(dependencies)

      expect(sourceWords(result)).toEqual([[['100:yaaqov']], [['200:vayomer']]])
      expect(dependencies.loadInterlinearChapterTokens).toHaveBeenCalledTimes(1)
      expect(dependencies.getChapterVerses).not.toHaveBeenCalledWith('BHG', 1, 31)
    })

    it('still fails when the chapter itself cannot be read', async () => {
      const dependencies = createShiftedReverseDependencies({
        bhgVerses: { 31: [{ Verset: 55, Texte: 'yaaqov' }] },
        tokensByChapter: { 31: { 55: [sourceToken(100, 0, 6, 'H3290')] } },
        spansByVerse: { 1: [targetSpan(0, [100], ['H3290'])] },
      })
      dependencies.loadInterlinearChapterTokens.mockRejectedValueOnce(
        new ResourceAccessError('NETWORK_OFFLINE')
      )

      const result = await loadShiftedChapter(dependencies)

      expect(result.success).toBe(false)
      expect(dependencies.loadInterlinearChapterTokens).toHaveBeenCalledTimes(1)
    })
  })

  it('fails the requested reverse interlinear mode without another locale or lexical reconstruction', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockImplementation(async version =>
      version === 'BHG'
        ? [{ Livre: 5, Chapitre: 12, Verset: 1, Texte: 'אֵלֶּה' }]
        : [{ Livre: 5, Chapitre: 12, Verset: 1, Texte: 'Voici' }]
    )
    const loadReverseInterlinearChapterSpans = jest.fn().mockResolvedValue({
      1: [
        {
          ordinal: 0,
          startOffset: 0,
          length: 5,
          identities: [{ kind: 'strong', code: 'H0428' }],
          stepTokenIds: [1],
        },
      ],
    })
    const loadInterlinearChapterTokens = jest
      .fn()
      .mockRejectedValue(new ResourceAccessError('TEMPORARY_UNAVAILABLE'))

    await expect(
      loadBibleContentChapter(
        {
          book: 5,
          chapter: 12,
          version: 'DBR',
          strongMode: 'reverse-interlinear',
          interlinearLocale: 'fr',
        },
        {
          ...dependencies,
          loadReverseInterlinearChapterSpans,
          loadInterlinearChapterTokens,
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ type: 'RESOURCE_TEMPORARY_UNAVAILABLE' }),
      })
    )
    expect(loadInterlinearChapterTokens).toHaveBeenCalledTimes(1)
    expect(loadInterlinearChapterTokens).toHaveBeenCalledWith('BHG', 'fr', 5, 12)
  })

  it('preserves a BHG chapter failure instead of producing an empty reverse interlinear', async () => {
    const dependencies = createDependencies()
    dependencies.chapterAdapter.loadChapter
      .mockResolvedValueOnce({
        status: 'available',
        verses: [{ Livre: 5, Chapitre: 12, Verset: 1, Texte: 'Voici' }],
      })
      .mockResolvedValueOnce({
        status: 'unavailable',
        reason: 'temporary-unavailable',
      })

    const result = await loadBibleContentChapter(
      {
        book: 5,
        chapter: 12,
        version: 'LSG',
        strongMode: 'reverse-interlinear',
        interlinearLocale: 'fr',
      },
      {
        ...dependencies,
        loadReverseInterlinearChapterSpans: jest.fn().mockResolvedValue({ 1: [] }),
        loadInterlinearChapterTokens: jest.fn().mockResolvedValue({ 1: [] }),
      }
    )

    expect(result).toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ type: 'RESOURCE_TEMPORARY_UNAVAILABLE' }),
      })
    )
  })

  it('uses the configured Strong access for an online reverse interlinear chapter', async () => {
    const chapterAdapter: BibleChapterAdapter = {
      loadChapter: jest.fn(async version => ({
        status: 'available' as const,
        presentation: 'canonical' as const,
        ...(version === 'BHG' ? { textRevision: 'bhg-current' } : {}),
        verses: [
          {
            Livre: 1,
            Chapitre: 1,
            Verset: 1,
            Texte: version === 'BHG' ? 'בְּרֵאשִׁית' : 'Au commencement',
          },
        ],
      })),
      loadCoverage: jest.fn(),
    }
    const loadChapterSpans = jest.fn().mockResolvedValue({
      status: 'available',
      provenance: { versionId: 'LSG', datasetId: 'LSG', isFallback: false },
      spansByVerse: {
        1: [
          {
            ordinal: 0,
            startOffset: 3,
            length: 12,
            identities: [{ kind: 'strong', code: 'H7225' }],
            stepTokenIds: [1],
          },
        ],
      },
    })
    const loadChapterTokens = jest.fn().mockResolvedValue({
      textRevision: 'bhg-current',
      tokensByVerse: {
        1: [
          {
            id: 1,
            ordinal: 0,
            startOffset: 0,
            length: 11,
            segments: [
              {
                ordinal: 0,
                startOffset: 0,
                length: 11,
                transliteration: 'be.re.Shit',
                lemma: 'רֵאשִׁית',
                morphology: 'HNcfsa',
                gloss: 'commencement',
                identities: [{ kind: 'strong', code: 'H7225' }],
              },
            ],
          },
        ],
      },
    })
    const access = createBibleContentAccess(
      chapterAdapter,
      { loadChapterSpans },
      { getAvailability: jest.fn(), loadChapterTokens }
    )

    await expect(
      access.loadChapter({
        book: 1,
        chapter: 1,
        version: 'LSG',
        strongMode: 'reverse-interlinear',
        interlinearLocale: 'fr',
      })
    ).resolves.toEqual(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({ kind: 'reverse-interlinear' }),
      })
    )
    expect(loadChapterSpans).toHaveBeenCalledWith({
      currentVersionId: 'LSG',
      defaultVersionId: 'LSG',
      fallbackVersionIds: [],
      book: 1,
      chapter: 1,
    })
  })

  it('keeps reverse interlinear visible and warns when its text revision differs', async () => {
    const chapterAdapter: BibleChapterAdapter = {
      loadChapter: jest.fn(async version => ({
        status: 'available' as const,
        presentation: 'canonical' as const,
        textRevision: version === 'LSG' ? 'lsg-current' : 'bhg-current',
        textSha256: version === 'LSG' ? '1'.repeat(64) : '2'.repeat(64),
        verses: [
          {
            Livre: 1,
            Chapitre: 1,
            Verset: 1,
            Texte: version === 'BHG' ? 'בְּרֵאשִׁית' : 'Au commencement',
          },
        ],
      })),
      loadCoverage: jest.fn(),
    }
    const access = createBibleContentAccess(
      chapterAdapter,
      {
        loadChapterSpans: jest.fn().mockResolvedValue({
          status: 'available',
          provenance: { versionId: 'LSG', datasetId: 'LSG', isFallback: false },
          textRevision: 'lsg-stale',
          textSha256: '0'.repeat(64),
          spansByVerse: { 1: [] },
        }),
      },
      {
        getAvailability: jest.fn(),
        loadChapterTokens: jest.fn().mockResolvedValue({
          tokensByVerse: {},
          textRevision: 'bhg-current',
          textSha256: '2'.repeat(64),
        }),
      }
    )

    await expect(
      access.loadChapter({
        book: 1,
        chapter: 1,
        version: 'LSG',
        strongMode: 'reverse-interlinear',
        interlinearLocale: 'fr',
      })
    ).resolves.toEqual(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({ kind: 'reverse-interlinear' }),
      })
    )
    expect(chapterAdapter.loadChapter).toHaveBeenCalledTimes(2)
  })

  describe('BHG tokens and the text they were built for', () => {
    afterEach(() => {
      jest.restoreAllMocks()
    })

    const heldText = 'בְּרֵאשִׁית בָּרָא'
    // The published text gained a word at the start: every offset moved.
    const publishedText = 'וְ בְּרֵאשִׁית בָּרָא'
    const token = (startOffset: number, length: number) => ({
      id: 1,
      ordinal: 0,
      startOffset,
      length,
      segments: [
        {
          ordinal: 0,
          startOffset: 0,
          length,
          transliteration: 'be.re.Shit',
          lemma: 'רֵאשִׁית',
          morphology: 'HNcfsa',
          gloss: 'commencement',
          identities: [{ kind: 'strong' as const, code: 'H7225' }],
        },
      ],
    })
    const chapter = (text: string, textRevision: string | undefined, sha = '1') => ({
      status: 'available' as const,
      presentation: 'legacy-sidecars' as const,
      ...(textRevision ? { textRevision, textSha256: sha.repeat(64) } : {}),
      verses: [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: text }],
    })
    const request = {
      book: 1,
      chapter: 1,
      version: 'BHG',
      interlinearMode: 'interlinear' as const,
      interlinearLocale: 'fr' as const,
    }
    const createAccess = ({
      held,
      tokens,
      loadBaseChapter,
    }: {
      held: ReturnType<typeof chapter>
      tokens: Record<string, unknown>
      loadBaseChapter?: jest.Mock
    }) => {
      const chapterAdapter: BibleChapterAdapter = {
        loadChapter: jest.fn(async () => held),
        loadCoverage: jest.fn(),
      }
      return {
        chapterAdapter,
        access: createBibleContentAccess(
          chapterAdapter,
          { loadChapterSpans: jest.fn() },
          {
            getAvailability: jest.fn(),
            loadChapterTokens: jest.fn().mockResolvedValue(tokens),
            ...(loadBaseChapter ? { loadBaseChapter } : {}),
          }
        ),
      }
    }

    it('lays tokens on the held text when they were built for it', async () => {
      const loadBaseChapter = jest.fn()
      const { access } = createAccess({
        held: chapter(heldText, 'bhg-held'),
        tokens: {
          tokensByVerse: { 1: [token(0, 11)] },
          textRevision: 'bhg-held',
          textSha256: '1'.repeat(64),
        },
        loadBaseChapter,
      })

      const result = await access.loadChapter(request)

      expect(result).toMatchObject({
        success: true,
        data: {
          kind: 'interlinear',
          textRevision: 'bhg-held',
          verses: [{ Texte: heldText, InterlinearTokens: [{ startOffset: 0, length: 11 }] }],
        },
      })
      expect(loadBaseChapter).not.toHaveBeenCalled()
    })

    it('reads the published text online when the tokens were built for another revision', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined)
      const loadBaseChapter = jest.fn(async () => ({
        ...chapter(publishedText, 'bhg-published', '2'),
        presentation: 'canonical' as const,
      }))
      const { access } = createAccess({
        held: chapter(heldText, 'bhg-held'),
        tokens: {
          tokensByVerse: { 1: [token(3, 11)] },
          textRevision: 'bhg-published',
          textSha256: '2'.repeat(64),
        },
        loadBaseChapter,
      })

      const result = await access.loadChapter(request)

      expect(loadBaseChapter).toHaveBeenCalledWith(expect.objectContaining({ book: 1, chapter: 1 }))
      expect(result).toMatchObject({
        success: true,
        data: {
          kind: 'interlinear',
          presentation: 'canonical',
          textRevision: 'bhg-published',
          textSha256: '2'.repeat(64),
          verses: [{ Texte: publishedText, InterlinearTokens: [{ startOffset: 3, length: 11 }] }],
        },
      })
    })

    it.each([
      ['a held text that names no revision', undefined],
      ['a held text of another revision', 'bhg-held'],
    ])('never lays tokens on %s without the text they were built for', async (_label, held) => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined)
      jest.spyOn(console, 'log').mockImplementation(() => undefined)
      const { access } = createAccess({
        held: chapter(heldText, held),
        tokens: { tokensByVerse: { 1: [token(3, 11)] }, textRevision: 'bhg-published' },
      })

      await expect(access.loadChapter(request)).resolves.toMatchObject({
        success: false,
        error: { type: 'RESOURCE_INTEGRITY_ERROR' },
      })
    })

    it('fails the presentation while the published text and index disagree', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined)
      jest.spyOn(console, 'log').mockImplementation(() => undefined)
      const { access } = createAccess({
        held: chapter(heldText, 'bhg-held'),
        tokens: { tokensByVerse: { 1: [token(3, 11)] }, textRevision: 'bhg-next' },
        loadBaseChapter: jest.fn(async () => chapter(publishedText, 'bhg-published', '2')),
      })

      await expect(access.loadChapter(request)).resolves.toMatchObject({
        success: false,
        error: { type: 'RESOURCE_TEMPORARY_UNAVAILABLE' },
      })
    })

    it('cuts reverse-interlinear words out of the text their tokens were built for', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined)
      const chapterAdapter: BibleChapterAdapter = {
        loadChapter: jest.fn(async version =>
          version === 'BHG'
            ? chapter(heldText, 'bhg-held')
            : {
                status: 'available' as const,
                presentation: 'canonical' as const,
                verses: [{ Livre: 1, Chapitre: 1, Verset: 1, Texte: 'Au commencement' }],
              }
        ),
        loadCoverage: jest.fn(),
      }
      const access = createBibleContentAccess(
        chapterAdapter,
        {
          loadChapterSpans: jest.fn().mockResolvedValue({
            status: 'available',
            provenance: { versionId: 'LSG', datasetId: 'LSG', isFallback: false },
            spansByVerse: {
              1: [
                {
                  ordinal: 0,
                  startOffset: 3,
                  length: 12,
                  identities: [{ kind: 'strong', code: 'H7225' }],
                  stepTokenIds: [1],
                },
              ],
            },
          }),
        },
        {
          getAvailability: jest.fn(),
          loadChapterTokens: jest.fn().mockResolvedValue({
            tokensByVerse: { 1: [token(3, 11)] },
            textRevision: 'bhg-published',
          }),
          loadBaseChapter: jest.fn(async () => chapter(publishedText, 'bhg-published', '2')),
        }
      )

      const result = await access.loadChapter({
        book: 1,
        chapter: 1,
        version: 'LSG',
        strongMode: 'reverse-interlinear',
        interlinearLocale: 'fr',
      })

      expect(result).toMatchObject({
        success: true,
        data: {
          kind: 'reverse-interlinear',
          verses: [
            {
              ReverseInterlinearSpans: [
                { sourceTokens: [{ surface: publishedText.slice(3, 14) }] },
              ],
            },
          ],
        },
      })
    })
  })

  it('returns BIBLE_NOT_FOUND when a chapter has no rows and the version needs download', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockResolvedValue([])
    dependencies.getIfVersionNeedsDownload.mockResolvedValue(true)

    await expect(
      loadBibleContentChapter({ book: 1, chapter: 1, version: 'LSG' }, dependencies)
    ).resolves.toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          type: 'BIBLE_NOT_FOUND',
          recoveries: ['acquire-offline-copy'],
        }),
      })
    )
  })

  it('returns CHAPTER_NOT_FOUND when a chapter has no rows but the version is installed', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockResolvedValue([])

    await expect(
      loadBibleContentChapter({ book: 1, chapter: 999, version: 'LSG' }, dependencies)
    ).resolves.toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ type: 'CHAPTER_NOT_FOUND' }),
      })
    )
  })

  it('maps database corruption errors to structured chapter errors', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockRejectedValue(new Error('no such table: verses'))

    await expect(
      loadBibleContentChapter({ book: 1, chapter: 1, version: 'LSG' }, dependencies)
    ).resolves.toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          type: 'OFFLINE_COPY_INVALID',
          recoveries: ['manage-offline-copies', 'reset-offline-store'],
        }),
      })
    )
  })

  it('maps a temporary source failure to retry instead of a download action', async () => {
    const dependencies = createDependencies()
    const loadChapter = dependencies.chapterAdapter.loadChapter as jest.MockedFunction<
      BibleChapterAdapter['loadChapter']
    >
    loadChapter.mockResolvedValue({
      status: 'unavailable',
      reason: 'temporary-unavailable',
    })

    await expect(
      loadBibleContentChapter({ book: 1, chapter: 1, version: 'LSG' }, dependencies)
    ).resolves.toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          type: 'RESOURCE_TEMPORARY_UNAVAILABLE',
          recoveries: ['retry'],
        }),
      })
    )
  })

  it('preserves HTTP diagnostics when coverage loading fails', async () => {
    const chapterAdapter: BibleChapterAdapter = {
      loadChapter: jest.fn(),
      loadCoverage: jest.fn().mockResolvedValue({
        status: 'unavailable',
        reason: 'temporary-unavailable',
        diagnostics: {
          httpStatus: 429,
          requestId: 'coverage-request',
          retryAfterSeconds: 60,
          serverCode: 'RESOURCE_RATE_LIMITED',
        },
      }),
    }
    const access = createBibleContentAccess(chapterAdapter)

    await expect(access.loadCoverage('LSG')).rejects.toMatchObject({
      code: 'TEMPORARY_UNAVAILABLE',
      httpStatus: 429,
      requestId: 'coverage-request',
      retryAfterSeconds: 60,
      serverCode: 'RESOURCE_RATE_LIMITED',
    })
  })

  it('preserves structured Bible loading errors', async () => {
    const dependencies = createDependencies()
    dependencies.getChapterVerses.mockRejectedValue(new BibleLoadingError('BIBLE_NOT_FOUND', 'LSG'))

    await expect(
      loadBibleContentChapter({ book: 1, chapter: 1, version: 'LSG' }, dependencies)
    ).resolves.toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ type: 'BIBLE_NOT_FOUND' }),
      })
    )
  })
})
