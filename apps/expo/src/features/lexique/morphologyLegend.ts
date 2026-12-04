// The legend of the morphology (parsing) codes shown in the interlinear and on Strong pages:
// what each letter of a STEPBible code stands for (TEHMC for Hebrew and Aramaic, TEGMC for
// Greek, after OpenScriptures and Robinson). The meaning of a whole code comes from the Strong
// lexicon (`MorphologyCodes`); this table explains its parts.

export type MorphologyLegendLanguage = 'hebrew' | 'aramaic' | 'greek'

type Label = { fr: string; en: string }

export type MorphologyLegendEntry = {
  /** The letters as written in a code: `q`, `3`, `ADV`, `ATT`. */
  key: string
  label: Label
  note?: Label
}

export type MorphologyLegendSection = {
  id: string
  title: Label
  note?: Label
  entries: MorphologyLegendEntry[]
}

export type MorphologyLegendTable = {
  language: MorphologyLegendLanguage
  title: Label
  /** How a code is put together, with one example taken apart. */
  shape: Label
  example: string
  sections: MorphologyLegendSection[]
}

export type MorphologySegment = {
  /** The letters of the code this segment covers. */
  text: string
  sectionId: string
  key: string
  label: Label
}

export type DecodedMorphologyCode = {
  code: string
  language: MorphologyLegendLanguage
  segments: MorphologySegment[]
  /** Letters the legend does not know, left as they are. */
  unknown: string[]
}

const entry = (key: string, fr: string, en: string, note?: Label): MorphologyLegendEntry => ({
  key,
  label: { fr, en },
  ...(note ? { note } : {}),
})

const stem = (key: string, name: string, fr: string, en: string) =>
  entry(key, name, name, { fr, en })

// ---------- Hebrew and Aramaic ----------

const semiticLanguage: MorphologyLegendSection = {
  id: 'language',
  title: { fr: 'Langue', en: 'Language' },
  entries: [entry('H', 'hébreu', 'Hebrew'), entry('A', 'araméen', 'Aramaic')],
}

const semiticFunction: MorphologyLegendSection = {
  id: 'function',
  title: { fr: 'Nature du mot', en: 'Part of speech' },
  note: {
    fr: 'La deuxième lettre. Elle décide de la lecture des lettres suivantes.',
    en: 'The second letter. It decides how the following letters read.',
  },
  entries: [
    entry('V', 'verbe', 'verb'),
    entry('N', 'nom', 'noun'),
    entry('A', 'adjectif', 'adjective'),
    entry('P', 'pronom', 'pronoun'),
    entry('S', 'suffixe', 'suffix'),
    entry('T', 'particule', 'particle'),
    entry('R', 'préposition', 'preposition'),
    entry('C', 'conjonction', 'conjunction'),
    entry('c', 'conjonction consécutive (waw)', 'sequential conjunction (vav)'),
    entry('D', 'adverbe', 'adverb'),
  ],
}

const hebrewStems: MorphologyLegendSection = {
  id: 'stem',
  title: { fr: 'Thème verbal (hébreu)', en: 'Verb stem (Hebrew)' },
  note: {
    fr: 'Après le V. Le thème donne la valeur de l’action et sa voix.',
    en: 'After the V. The stem gives the kind of action and its voice.',
  },
  entries: [
    stem('q', 'Qal', 'simple, actif', 'simple, active'),
    stem('N', 'Niphal', 'simple, passif ou réfléchi', 'simple, passive or reflexive'),
    stem('p', 'Piel', 'intensif, actif', 'intensive, active'),
    stem('P', 'Pual', 'intensif, passif', 'intensive, passive'),
    stem('h', 'Hiphil', 'causatif, actif', 'causative, active'),
    stem('H', 'Hophal', 'causatif, passif', 'causative, passive'),
    stem('t', 'Hithpael', 'intensif, réfléchi', 'intensive, reflexive'),
    stem('O', 'Polal', 'intensif, passif', 'intensive, passive'),
    stem('D', 'Nithpael', 'intensif, passif', 'intensive, passive'),
    stem('u', 'Hothpaal', 'intensif, passif', 'intensive, passive'),
    stem('c', 'Tiphil', 'causatif, actif', 'causative, active'),
    stem('v', 'Hishtaphel', 'causatif, réfléchi', 'causative, reflexive'),
  ],
}

const aramaicStems: MorphologyLegendSection = {
  id: 'stem',
  title: { fr: 'Thème verbal (araméen)', en: 'Verb stem (Aramaic)' },
  note: {
    fr: 'Après le V. Le thème donne la valeur de l’action et sa voix.',
    en: 'After the V. The stem gives the kind of action and its voice.',
  },
  entries: [
    stem('q', 'Peal', 'simple, actif', 'simple, active'),
    stem('Q', 'Peil', 'simple, passif', 'simple, passive'),
    stem('i', 'Hitpeel', 'simple, réfléchi', 'simple, reflexive'),
    stem('p', 'Pael', 'intensif, actif', 'intensive, active'),
    entry('P', 'Pual ou Hitpeel', 'Pual or Hitpeel', {
      fr: 'intensif, passif',
      en: 'intensive, passive',
    }),
    stem('u', 'Hitpael', 'intensif, passif', 'intensive, passive'),
    stem('M', 'Hitpaal', 'intensif, réfléchi', 'intensive, reflexive'),
    stem('h', 'Haphel', 'causatif, actif', 'causative, active'),
    stem('a', 'Aphel', 'causatif, actif', 'causative, active'),
    stem('e', 'Shaphel', 'causatif, actif', 'causative, active'),
    stem('H', 'Hophal', 'causatif, passif', 'causative, passive'),
    stem('v', 'Ishtaphel', 'causatif, réfléchi', 'causative, reflexive'),
  ],
}

const COHORTATIVE: Label = { fr: 'cohortatif', en: 'cohortative' }
const INFINITIVE_CONSTRUCT: Label = { fr: 'infinitif construit', en: 'infinitive construct' }

const semiticVerbForm: MorphologyLegendSection = {
  id: 'form',
  title: { fr: 'Forme verbale', en: 'Verb form' },
  note: {
    fr: 'Après le thème. Le parfait dit une action accomplie, l’imparfait une action inaccomplie ; la forme consécutive (avec waw) suit le verbe qui la précède.',
    en: 'After the stem. The perfect tells a completed action, the imperfect an incomplete one; the sequential form (with vav) follows the verb before it.',
  },
  entries: [
    entry('p', 'parfait', 'perfect'),
    entry('q', 'parfait consécutif', 'sequential perfect'),
    entry('i', 'imparfait', 'imperfect'),
    entry('n', 'imparfait (indicatif)', 'imperfect (indicative)'),
    entry('w', 'imparfait consécutif', 'sequential imperfect'),
    entry('u', 'imparfait avec conjonction', 'imperfect with conjunction'),
    entry('j', 'jussif', 'jussive'),
    entry('c', 'infinitif construit ou cohortatif', 'infinitive construct or cohortative', {
      fr: 'cohortatif quand une personne suit',
      en: 'cohortative when a person follows',
    }),
    entry('a', 'infinitif absolu', 'infinitive absolute'),
    entry('v', 'impératif', 'imperative'),
    entry('r', 'participe', 'participle'),
    entry('s', 'participe passif', 'passive participle'),
  ],
}

const semiticNounType: MorphologyLegendSection = {
  id: 'nounType',
  title: { fr: 'Type de nom', en: 'Noun type' },
  note: { fr: 'Après le N.', en: 'After the N.' },
  entries: [
    entry('c', 'nom commun', 'common noun'),
    entry('p', 'nom propre', 'proper noun'),
    entry('g', 'gentilé (nom d’un peuple)', 'gentilic (name of a people)'),
    entry('t', 'titre', 'title'),
  ],
}

const semiticAdjectiveType: MorphologyLegendSection = {
  id: 'adjectiveType',
  title: { fr: 'Type d’adjectif', en: 'Adjective type' },
  note: { fr: 'Après le A.', en: 'After the A.' },
  entries: [
    entry('a', 'adjectif', 'adjective'),
    entry('c', 'nombre cardinal', 'cardinal number'),
    entry('o', 'nombre ordinal', 'ordinal number'),
  ],
}

const semiticPronounType: MorphologyLegendSection = {
  id: 'pronounType',
  title: { fr: 'Type de pronom', en: 'Pronoun type' },
  note: { fr: 'Après le P.', en: 'After the P.' },
  entries: [entry('p', 'personnel', 'personal'), entry('i', 'interrogatif', 'interrogative')],
}

const semiticSuffixType: MorphologyLegendSection = {
  id: 'suffixType',
  title: { fr: 'Type de suffixe', en: 'Suffix type' },
  note: { fr: 'Après le S.', en: 'After the S.' },
  entries: [
    entry('p', 'pronominal', 'pronominal'),
    entry('d', 'directionnel (vers…)', 'directional (toward…)'),
    entry('h', 'hé paragogique', 'paragogic he'),
    entry('n', 'noun paragogique', 'paragogic nun'),
  ],
}

const semiticParticleType: MorphologyLegendSection = {
  id: 'particleType',
  title: { fr: 'Type de particule', en: 'Particle type' },
  note: { fr: 'Après le T.', en: 'After the T.' },
  entries: [
    entry('d', 'article défini', 'definite article'),
    entry('a', 'article défini (araméen)', 'definite article (Aramaic)'),
    entry('o', 'marqueur du complément d’objet', 'direct object marker'),
    entry('n', 'négation', 'negative'),
    entry('i', 'interrogative', 'interrogative'),
    entry('c', 'conditionnelle', 'conditional'),
    entry('m', 'démonstrative', 'demonstrative'),
    entry('r', 'relative', 'relative'),
    entry('j', 'interjection', 'interjection'),
  ],
}

const semiticPreposition: MorphologyLegendSection = {
  id: 'prepositionForm',
  title: { fr: 'Préposition', en: 'Preposition' },
  note: { fr: 'Après le R.', en: 'After the R.' },
  entries: [entry('d', 'avec l’article', 'with the article')],
}

const semiticPerson: MorphologyLegendSection = {
  id: 'person',
  title: { fr: 'Personne', en: 'Person' },
  entries: [
    entry('1', '1re personne', '1st person'),
    entry('2', '2e personne', '2nd person'),
    entry('3', '3e personne', '3rd person'),
  ],
}

const semiticGender: MorphologyLegendSection = {
  id: 'gender',
  title: { fr: 'Genre', en: 'Gender' },
  note: {
    fr: 'Pour un nom propre : m un homme, f une femme, l un lieu, t un titre.',
    en: 'For a proper noun: m a man, f a woman, l a place, t a title.',
  },
  entries: [
    entry('m', 'masculin', 'masculine'),
    entry('f', 'féminin', 'feminine'),
    entry('c', 'commun (les deux genres)', 'common (either gender)'),
    entry('b', 'les deux genres', 'either gender'),
    entry('l', 'lieu', 'place'),
    entry('t', 'titre', 'title'),
  ],
}

const semiticNumber: MorphologyLegendSection = {
  id: 'number',
  title: { fr: 'Nombre', en: 'Number' },
  entries: [
    entry('s', 'singulier', 'singular'),
    entry('p', 'pluriel', 'plural'),
    entry('d', 'duel', 'dual'),
  ],
}

const semiticState: MorphologyLegendSection = {
  id: 'state',
  title: { fr: 'État', en: 'State' },
  note: {
    fr: 'Le construit lie le mot au suivant (« le roi de… ») ; le déterminé porte l’article araméen.',
    en: 'The construct binds the word to the next one (“the king of…”); the determined one carries the Aramaic article.',
  },
  entries: [
    entry('a', 'absolu', 'absolute'),
    entry('c', 'construit', 'construct'),
    entry('d', 'déterminé (défini)', 'determined (definite)'),
  ],
}

const semiticSections = (stems: MorphologyLegendSection) => [
  semiticLanguage,
  semiticFunction,
  stems,
  semiticVerbForm,
  semiticPerson,
  semiticGender,
  semiticNumber,
  semiticState,
  semiticNounType,
  semiticAdjectiveType,
  semiticPronounType,
  semiticSuffixType,
  semiticParticleType,
  semiticPreposition,
]

const SEMITIC_SHAPE: Label = {
  fr: 'Une lettre par information, collées : la langue, la nature du mot, puis ce qui en dépend. Un mot fait de plusieurs morceaux (préfixe, suffixe) a un code par morceau.',
  en: 'One letter per piece of information, run together: the language, the part of speech, then what depends on it. A word made of several pieces (prefix, suffix) has one code per piece.',
}

// ---------- Greek ----------

const greekFunction: MorphologyLegendSection = {
  id: 'function',
  title: { fr: 'Nature du mot', en: 'Part of speech' },
  note: {
    fr: 'Avant le premier tiret.',
    en: 'Before the first hyphen.',
  },
  entries: [
    entry('V', 'verbe', 'verb'),
    entry('N', 'nom', 'noun'),
    entry('A', 'adjectif', 'adjective'),
    entry('T', 'article défini', 'definite article'),
    entry('P', 'pronom personnel', 'personal pronoun'),
    entry('R', 'pronom relatif', 'relative pronoun'),
    entry('D', 'pronom démonstratif', 'demonstrative pronoun'),
    entry('I', 'pronom interrogatif', 'interrogative pronoun'),
    entry('X', 'pronom indéfini', 'indefinite pronoun'),
    entry('F', 'pronom réfléchi', 'reflexive pronoun'),
    entry('C', 'pronom réciproque', 'reciprocal pronoun'),
    entry('K', 'pronom corrélatif', 'correlative pronoun'),
    entry('Q', 'pronom corrélatif ou interrogatif', 'correlative or interrogative pronoun'),
    entry('S', 'pronom possessif', 'possessive pronoun'),
    entry('ADV', 'adverbe', 'adverb'),
    entry('CONJ', 'conjonction', 'conjunction'),
    entry('COND', 'conjonction conditionnelle', 'conditional conjunction'),
    entry('PREP', 'préposition', 'preposition'),
    entry('PRT', 'particule', 'particle'),
    entry('INJ', 'interjection', 'interjection'),
    entry('NUI', 'nombre indéclinable', 'indeclinable numeral'),
    entry('ARAM', 'mot araméen translittéré', 'transliterated Aramaic word'),
  ],
}

const greekTense: MorphologyLegendSection = {
  id: 'tense',
  title: { fr: 'Temps', en: 'Tense' },
  note: {
    fr: 'Verbes : la première lettre après le tiret. Un 2 devant marque la seconde forme (2e aoriste…).',
    en: 'Verbs: the first letter after the hyphen. A 2 before it marks the second form (2nd aorist…).',
  },
  entries: [
    entry('P', 'présent', 'present'),
    entry('I', 'imparfait', 'imperfect'),
    entry('F', 'futur', 'future'),
    entry('A', 'aoriste', 'aorist'),
    entry('R', 'parfait', 'perfect'),
    entry('L', 'plus-que-parfait', 'pluperfect'),
    entry('X', 'temps non indiqué', 'no tense stated'),
    entry('2', 'seconde forme', 'second form'),
  ],
}

const greekVoice: MorphologyLegendSection = {
  id: 'voice',
  title: { fr: 'Voix', en: 'Voice' },
  note: {
    fr: 'Verbes : la lettre après le temps. Un déponent a une forme moyenne ou passive et un sens actif.',
    en: 'Verbs: the letter after the tense. A deponent has a middle or passive form and an active meaning.',
  },
  entries: [
    entry('A', 'active', 'active'),
    entry('M', 'moyenne', 'middle'),
    entry('P', 'passive', 'passive'),
    entry('E', 'moyenne ou passive', 'middle or passive'),
    entry('D', 'moyenne déponente', 'middle deponent'),
    entry('O', 'passive déponente', 'passive deponent'),
    entry('N', 'moyenne ou passive déponente', 'middle or passive deponent'),
    entry('Q', 'active impersonnelle', 'impersonal active'),
    entry('X', 'voix non indiquée', 'no voice stated'),
  ],
}

const greekMood: MorphologyLegendSection = {
  id: 'mood',
  title: { fr: 'Mode', en: 'Mood' },
  note: { fr: 'Verbes : la lettre après la voix.', en: 'Verbs: the letter after the voice.' },
  entries: [
    entry('I', 'indicatif', 'indicative'),
    entry('S', 'subjonctif', 'subjunctive'),
    entry('O', 'optatif', 'optative'),
    entry('M', 'impératif', 'imperative'),
    entry('N', 'infinitif', 'infinitive'),
    entry('P', 'participe', 'participle'),
  ],
}

const greekPerson: MorphologyLegendSection = {
  id: 'person',
  title: { fr: 'Personne', en: 'Person' },
  entries: [
    entry('1', '1re personne', '1st person'),
    entry('2', '2e personne', '2nd person'),
    entry('3', '3e personne', '3rd person'),
  ],
}

const greekCase: MorphologyLegendSection = {
  id: 'case',
  title: { fr: 'Cas', en: 'Case' },
  note: {
    fr: 'Le rôle du mot dans la phrase : sujet (nominatif), complément du nom (génitif), complément d’attribution (datif), complément d’objet (accusatif), interpellation (vocatif).',
    en: 'The word’s role in the sentence: subject (nominative), possession (genitive), indirect object (dative), direct object (accusative), address (vocative).',
  },
  entries: [
    entry('N', 'nominatif', 'nominative'),
    entry('G', 'génitif', 'genitive'),
    entry('D', 'datif', 'dative'),
    entry('A', 'accusatif', 'accusative'),
    entry('V', 'vocatif', 'vocative'),
  ],
}

const greekNumber: MorphologyLegendSection = {
  id: 'number',
  title: { fr: 'Nombre', en: 'Number' },
  entries: [entry('S', 'singulier', 'singular'), entry('P', 'pluriel', 'plural')],
}

const greekGender: MorphologyLegendSection = {
  id: 'gender',
  title: { fr: 'Genre', en: 'Gender' },
  entries: [
    entry('M', 'masculin', 'masculine'),
    entry('F', 'féminin', 'feminine'),
    entry('N', 'neutre', 'neuter'),
  ],
}

const greekExtra: MorphologyLegendSection = {
  id: 'extra',
  title: { fr: 'Précisions en fin de code', en: 'Endings' },
  note: {
    fr: 'Après le dernier tiret. Le sens exact d’un mot est donné sur sa page Strong.',
    en: 'After the last hyphen. The exact meaning for a word is on its Strong page.',
  },
  entries: [
    entry('C', 'comparatif ou forme contractée', 'comparative or contracted form'),
    entry('S', 'superlatif', 'superlative'),
    entry('K', 'contraction avec καί (crase)', 'contracted with καί (crasis)'),
    entry('N', 'négatif', 'negative'),
    entry('I', 'interrogatif', 'interrogative'),
    entry('P', 'nom de personne', 'name of a person'),
    entry('L', 'nom de lieu', 'name of a place'),
    entry('T', 'titre', 'title'),
    entry('G', 'gentilé (nom d’un peuple)', 'gentilic (name of a people)'),
    entry('PG', 'gentilé d’une personne', 'gentilic of a person'),
    entry('LG', 'gentilé d’un lieu', 'gentilic of a place'),
    entry('TG', 'gentilé d’un titre', 'gentilic of a title'),
    entry('PRI', 'nom propre indéclinable', 'indeclinable proper noun'),
    entry('OI', 'autre nom indéclinable', 'other indeclinable noun'),
    entry('LI', 'lettre indéclinable', 'indeclinable letter'),
    entry('NUI', 'nombre indéclinable', 'indeclinable numeral'),
    entry('ABB', 'abrégé', 'abbreviated'),
    entry('ATT', 'forme attique', 'Attic form'),
    entry('A', 'forme éolienne', 'Aeolic form'),
    entry('AP', 'forme apocopée', 'apocopated form'),
    entry('IRR', 'forme irrégulière', 'irregular form'),
    entry('HEB', 'mot hébreu', 'Hebrew word'),
    entry('ARAM', 'mot araméen', 'Aramaic word'),
  ],
}

export const MORPHOLOGY_LEGEND: Record<MorphologyLegendLanguage, MorphologyLegendTable> = {
  hebrew: {
    language: 'hebrew',
    title: { fr: 'Hébreu', en: 'Hebrew' },
    shape: SEMITIC_SHAPE,
    example: 'HVqp3ms',
    sections: semiticSections(hebrewStems),
  },
  aramaic: {
    language: 'aramaic',
    title: { fr: 'Araméen', en: 'Aramaic' },
    shape: SEMITIC_SHAPE,
    example: 'AVhp3mp',
    sections: semiticSections(aramaicStems),
  },
  greek: {
    language: 'greek',
    title: { fr: 'Grec', en: 'Greek' },
    shape: {
      fr: 'Des groupes séparés par des tirets : la nature du mot, puis le temps, la voix et le mode d’un verbe, ou le cas, le nombre et le genre d’un nom, enfin d’éventuelles précisions.',
      en: 'Groups split by hyphens: the part of speech, then a verb’s tense, voice and mood, or a noun’s case, number and gender, then any endings.',
    },
    example: 'V-AAI-3S',
    sections: [
      greekFunction,
      greekTense,
      greekVoice,
      greekMood,
      greekPerson,
      greekCase,
      greekNumber,
      greekGender,
      greekExtra,
    ],
  },
}

export const MORPHOLOGY_LEGEND_LANGUAGES: MorphologyLegendLanguage[] = [
  'hebrew',
  'aramaic',
  'greek',
]

// ---------- decoding ----------

const findEntry = (section: MorphologyLegendSection, key: string) =>
  section.entries.find(candidate => candidate.key === key)

type Decoder = {
  segments: MorphologySegment[]
  unknown: string[]
  push: (section: MorphologyLegendSection, key: string, label?: Label) => boolean
}

const createDecoder = (): Decoder => {
  const segments: MorphologySegment[] = []
  const unknown: string[] = []
  return {
    segments,
    unknown,
    push: (section, key, label) => {
      const found = findEntry(section, key)
      if (!found) {
        unknown.push(key)
        return false
      }
      segments.push({ text: key, sectionId: section.id, key, label: label ?? found.label })
      return true
    },
  }
}

const decodeSemiticTail = (decoder: Decoder, tail: string) => {
  const personal = /^([123])([a-z])([a-z])$/u.exec(tail)
  if (personal) {
    decoder.push(semiticPerson, personal[1])
    decoder.push(semiticGender, personal[2])
    decoder.push(semiticNumber, personal[3])
    return
  }
  const nominal = /^([a-z])([a-z])([a-z])?$/u.exec(tail)
  if (nominal) {
    decoder.push(semiticGender, nominal[1])
    decoder.push(semiticNumber, nominal[2])
    if (nominal[3]) decoder.push(semiticState, nominal[3])
    return
  }
  if (tail.length === 1) {
    decoder.push(semiticState, tail)
    return
  }
  if (tail) decoder.unknown.push(tail)
}

const decodeSemitic = (code: string): DecodedMorphologyCode => {
  const language: MorphologyLegendLanguage = code[0] === 'A' ? 'aramaic' : 'hebrew'
  const decoder = createDecoder()
  decoder.push(semiticLanguage, code[0])
  const fn = code[1]
  if (!fn || !decoder.push(semiticFunction, fn)) {
    return { code, language, segments: decoder.segments, unknown: decoder.unknown }
  }
  const rest = code.slice(2)
  switch (fn) {
    case 'V': {
      decoder.push(language === 'aramaic' ? aramaicStems : hebrewStems, rest.slice(0, 1))
      const form = rest.slice(1, 2)
      const tail = rest.slice(2)
      if (form) {
        // `c` reads as a cohortative when a person follows, as an infinitive construct otherwise.
        const label =
          form === 'c' ? (/^[123]/u.test(tail) ? COHORTATIVE : INFINITIVE_CONSTRUCT) : undefined
        decoder.push(semiticVerbForm, form, label)
      }
      decodeSemiticTail(decoder, tail)
      break
    }
    case 'N':
      if (rest) decoder.push(semiticNounType, rest[0])
      // A proper noun only says whom or what it names.
      if (rest[0] === 'p' && rest.length === 2) decoder.push(semiticGender, rest[1])
      else decodeSemiticTail(decoder, rest.slice(1))
      break
    case 'A':
      if (rest) decoder.push(semiticAdjectiveType, rest[0])
      decodeSemiticTail(decoder, rest.slice(1))
      break
    case 'P':
      if (rest) decoder.push(semiticPronounType, rest[0])
      decodeSemiticTail(decoder, rest.slice(1))
      break
    case 'S':
      if (rest) decoder.push(semiticSuffixType, rest[0])
      decodeSemiticTail(decoder, rest.slice(1))
      break
    case 'T':
      if (rest) decoder.push(semiticParticleType, rest[0])
      if (rest.length > 1) decoder.unknown.push(rest.slice(1))
      break
    case 'R':
      if (rest) decoder.push(semiticPreposition, rest)
      break
    default:
      if (rest) decoder.unknown.push(rest)
  }
  return { code, language, segments: decoder.segments, unknown: decoder.unknown }
}

const decodeGreekVerb = (decoder: Decoder, parts: string[]) => {
  const [tvm = '', personOrCase, ...extras] = parts
  const verb = /^(2?)([A-Z])([A-Z])([A-Z])$/u.exec(tvm)
  if (verb) {
    if (verb[1]) decoder.push(greekTense, '2')
    decoder.push(greekTense, verb[2])
    decoder.push(greekVoice, verb[3])
    decoder.push(greekMood, verb[4])
  } else if (tvm) {
    decoder.unknown.push(tvm)
  }
  if (personOrCase && !decodeGreekInflection(decoder, personOrCase)) {
    decoder.push(greekExtra, personOrCase)
  }
  extras.forEach(extra => decoder.push(greekExtra, extra))
}

const decodeGreekInflection = (decoder: Decoder, part: string, possessive = false) => {
  const personNumber = /^([123])([SP])$/u.exec(part)
  if (personNumber) {
    decoder.push(greekPerson, personNumber[1])
    decoder.push(greekNumber, personNumber[2])
    return true
  }
  // A possessive gives its owner's person and number, then the case, number and gender of
  // what is owned: S-1PASF.
  const owned = possessive ? /^([123])([SP])([NGDAV])([SP])([MFN])$/u.exec(part) : null
  if (owned) {
    decoder.push(greekPerson, owned[1])
    decoder.push(greekNumber, owned[2])
    decoder.push(greekCase, owned[3])
    decoder.push(greekNumber, owned[4])
    decoder.push(greekGender, owned[5])
    return true
  }
  const declined = /^([123]?)([NGDAV])([SP])([MFN]?)$/u.exec(part)
  if (declined) {
    if (declined[1]) decoder.push(greekPerson, declined[1])
    decoder.push(greekCase, declined[2])
    decoder.push(greekNumber, declined[3])
    if (declined[4]) decoder.push(greekGender, declined[4])
    return true
  }
  return false
}

const decodeGreek = (code: string): DecodedMorphologyCode => {
  const decoder = createDecoder()
  const [fn = '', ...parts] = code.split('-')
  decoder.push(greekFunction, fn)
  if (fn === 'V') {
    decodeGreekVerb(decoder, parts)
  } else {
    parts.forEach((part, index) => {
      if (index === 0 && decodeGreekInflection(decoder, part, fn === 'S')) return
      decoder.push(greekExtra, part)
    })
  }
  return { code, language: 'greek', segments: decoder.segments, unknown: decoder.unknown }
}

// Greek words such as ADV or ARAM also start with an A.
const isSemiticCode = (code: string) =>
  /^[HA][A-Za-z][A-Za-z0-9]*$/u.test(code) && !findEntry(greekFunction, code)

/**
 * Takes a STEPBible morphology code apart, letter by letter, against the legend. A code the
 * legend cannot read at all (empty, or a lexicon code such as `H:N-M`) gives `undefined`.
 */
export const decodeMorphologyCode = (raw: string): DecodedMorphologyCode | undefined => {
  const code = raw.trim()
  if (!code || code.includes(':')) return undefined
  if (code.includes('-') || !isSemiticCode(code)) {
    const decoded = decodeGreek(code)
    return decoded.segments.length ? decoded : undefined
  }
  return decodeSemitic(code)
}

/** The language whose table should open first for these codes. */
export const getMorphologyLegendLanguage = (
  codes: readonly string[]
): MorphologyLegendLanguage | undefined =>
  codes.map(code => decodeMorphologyCode(code)?.language).find(Boolean)

export const pickMorphologyLabel = (label: Label, language: string): string =>
  language === 'fr' ? label.fr : label.en

/** The legend's route, opened on the codes of a tapped word when there are some. */
export const createMorphologyLegendRoute = (codes: readonly string[] = []) => ({
  pathname: '/strong/morphology' as const,
  params: codes.length ? { codes: codes.join(',') } : {},
})
