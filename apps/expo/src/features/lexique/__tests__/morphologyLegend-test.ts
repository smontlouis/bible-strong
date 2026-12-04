import {
  MORPHOLOGY_LEGEND,
  MORPHOLOGY_LEGEND_LANGUAGES,
  createMorphologyLegendRoute,
  decodeMorphologyCode,
  getMorphologyLegendLanguage,
} from '../morphologyLegend'

const readable = (code: string) =>
  decodeMorphologyCode(code)?.segments.map(segment => `${segment.text}=${segment.label.en}`)

// Codes of STEPBible's TEHMC and TEGMC, a few for each part of speech.
const SAMPLE_CODES = [
  'A-GSF-S',
  'A-GPF-LG',
  'A-DSF-L',
  'ADV',
  'ADV-L',
  'ADV-T',
  'ARAM',
  'C-DPN',
  'C-APM',
  'C-GPN',
  'COND-C',
  'COND',
  'CONJ',
  'CONJ-N',
  'CONJ-K',
  'D-APM',
  'D-APM-K',
  'D-DSF',
  'F-3DSF',
  'F-1ASM',
  'F-3NSM',
  'I-APN',
  'I-GPM',
  'I-DPF',
  'INJ-HEB',
  'INJ',
  'K-ASF',
  'K-NSN',
  'K-NPN',
  'N-GPM-L',
  'N-LI',
  'N-GPF-L',
  'N-PRI',
  'N-OI',
  'NUI',
  'P-1DP',
  'P-DPM',
  'P-NPM',
  'PREP',
  'PRT-N',
  'PRT-ARAM',
  'PRT',
  'Q-GPF',
  'Q-DSN',
  'Q-GPM',
  'R-GPM',
  'R-DPN',
  'R-GPF',
  'S-1PGPF',
  'S-1PNPF',
  'S-1PDPM',
  'T-ASF',
  'T-GSN',
  'T-NPN',
  'V-AAP-APF',
  'V-2RAP-APM',
  'V-AAM-2P',
  'V-RAN-ATT',
  'V-XXM-2P',
  'X-NPF',
  'X-GSM',
  'X-NPM',
  'AAabsc',
  'AAofsd',
  'AAcmpa',
  'AC',
  'AD',
  'ANgbsd',
  'ANgbsa',
  'ANpl',
  'APp3mp',
  'APp2ms',
  'APp1bp',
  'ARd',
  'AR',
  'ASp3fp',
  'ASp3ms',
  'ASn',
  'ATa',
  'ATr',
  'ATo',
  'AVQrmsa',
  'AVqrmpa',
  'AVhi3mp',
  'HAcbda',
  'HAobsa',
  'HAcfpa',
  'HC',
  'HD',
  'HNtmsc',
  'HNcmpd',
  'HNcmpc',
  'HPp1bs',
  'HPp3ms',
  'HPp2fs',
  'HRd',
  'HR',
  'HSp2fs',
  'HSn',
  'HSp1ms',
  'HTn',
  'HTm',
  'HTr',
  'HVNp2mp',
  'HVqi3ms',
  'HVhrmsc',
  'Hc',
]

describe('decodeMorphologyCode', () => {
  it('takes a Hebrew verb apart letter by letter', () => {
    expect(readable('HVqp3ms')).toEqual([
      'H=Hebrew',
      'V=verb',
      'q=Qal',
      'p=perfect',
      '3=3rd person',
      'm=masculine',
      's=singular',
    ])
  })

  it('reads the stems of Aramaic with their own table', () => {
    expect(decodeMorphologyCode('AVhp3mp')).toMatchObject({
      language: 'aramaic',
      segments: expect.arrayContaining([
        expect.objectContaining({ key: 'h', label: { fr: 'Haphel', en: 'Haphel' } }),
      ]),
    })
    expect(readable('AVqp3ms')?.[2]).toBe('q=Peal')
  })

  it('reads the form c from what follows it', () => {
    expect(readable('HVqc1cs')?.[3]).toBe('c=cohortative')
    expect(readable('HVqcc')).toEqual([
      'H=Hebrew',
      'V=verb',
      'q=Qal',
      'c=infinitive construct',
      'c=construct',
    ])
  })

  it('reads nouns, proper nouns and particles', () => {
    expect(readable('HNcmsa')).toEqual([
      'H=Hebrew',
      'N=noun',
      'c=common noun',
      'm=masculine',
      's=singular',
      'a=absolute',
    ])
    expect(readable('HNpm')).toEqual(['H=Hebrew', 'N=noun', 'p=proper noun', 'm=masculine'])
    expect(readable('HTd')).toEqual(['H=Hebrew', 'T=particle', 'd=definite article'])
  })

  it('takes Greek verbs and nouns apart group by group', () => {
    expect(readable('V-2AAI-3S')).toEqual([
      'V=verb',
      '2=second form',
      'A=aorist',
      'A=active',
      'I=indicative',
      '3=3rd person',
      'S=singular',
    ])
    expect(readable('N-NSF')).toEqual(['N=noun', 'N=nominative', 'S=singular', 'F=feminine'])
    expect(readable('V-PAP-NSM')?.slice(-3)).toEqual(['N=nominative', 'S=singular', 'M=masculine'])
  })

  it('reads a possessive as its owner, then what is owned', () => {
    expect(readable('S-1PASF')).toEqual([
      'S=possessive pronoun',
      '1=1st person',
      'P=plural',
      'A=accusative',
      'S=singular',
      'F=feminine',
    ])
  })

  it('keeps Greek words that start with an A out of Aramaic', () => {
    expect(decodeMorphologyCode('ADV')?.language).toBe('greek')
    expect(decodeMorphologyCode('ARAM')?.language).toBe('greek')
  })

  it('reads every sampled STEPBible code without leftover letters', () => {
    SAMPLE_CODES.forEach(code => {
      const decoded = decodeMorphologyCode(code)
      expect({ code, unknown: decoded?.unknown }).toEqual({ code, unknown: [] })
    })
  })

  it('leaves lexicon codes and empty codes alone', () => {
    expect(decodeMorphologyCode('H:N-M')).toBeUndefined()
    expect(decodeMorphologyCode(' ')).toBeUndefined()
  })
})

describe('MORPHOLOGY_LEGEND', () => {
  it('gives every letter one meaning per section, in French and English', () => {
    MORPHOLOGY_LEGEND_LANGUAGES.forEach(language => {
      MORPHOLOGY_LEGEND[language].sections.forEach(section => {
        const keys = section.entries.map(entry => entry.key)
        expect(new Set(keys).size).toBe(keys.length)
        section.entries.forEach(entry => {
          expect(entry.label.fr).toBeTruthy()
          expect(entry.label.en).toBeTruthy()
        })
      })
    })
  })

  it('takes each table’s example apart with that table', () => {
    MORPHOLOGY_LEGEND_LANGUAGES.forEach(language => {
      const decoded = decodeMorphologyCode(MORPHOLOGY_LEGEND[language].example)
      expect(decoded).toMatchObject({ language, unknown: [] })
    })
  })
})

describe('getMorphologyLegendLanguage', () => {
  it('opens on the language of the first code it can read', () => {
    expect(getMorphologyLegendLanguage(['H:N-M', 'N-NSF'])).toBe('greek')
    expect(getMorphologyLegendLanguage(['HR', 'HNcfsa'])).toBe('hebrew')
    expect(getMorphologyLegendLanguage([])).toBeUndefined()
  })
})

describe('createMorphologyLegendRoute', () => {
  it('passes the codes of a tapped word, comma-separated', () => {
    expect(createMorphologyLegendRoute(['HR', 'HNcfsa'])).toEqual({
      pathname: '/strong/morphology',
      params: { codes: 'HR,HNcfsa' },
    })
    expect(createMorphologyLegendRoute()).toEqual({ pathname: '/strong/morphology', params: {} })
  })
})
