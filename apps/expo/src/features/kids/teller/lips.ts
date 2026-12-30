/**
 * The shapes of a mouth: how wide it is, how far it opens, how round, and how much of its teeth is
 * seen. Lengths are in points of the portrait, which is drawn 1200 wide.
 */
export type Shape = readonly [width: number, open: number, round: number, teeth: number]

export const SHAPES = {
  rest: [1, 0, 0, 0],
  M: [0.9, 0, 0, 0],
  A: [1, 58, 0.25, 0.5],
  E: [1, 38, 0.1, 1],
  I: [1.12, 27, 0, 1],
  O: [0.56, 42, 1, 0],
  U: [0.34, 24, 1, 0],
  W: [0.52, 27, 0.9, 0],
  C: [0.86, 21, 0.05, 1],
  F: [0.8, 17, 0, 1],
  L: [0.86, 30, 0.1, 0.4],
} as const satisfies Record<string, Shape>
type ShapeName = keyof typeof SHAPES

const NAMES = Object.keys(SHAPES) as ShapeName[]
export const SHAPE_LIST: Shape[] = NAMES.map(name => SHAPES[name])

/** Letters, the shapes they are said with, one after the other, and after how many letters. */
type Rule = [letters: RegExp, shapes: string, after?: number]

const rule = (letters: string, shapes: string, after?: number): Rule => [
  new RegExp(`^(?:${letters})`),
  shapes,
  after,
]

const VOWELS = 'aeiouyàáâãäåèéêëìíîïòóôõöùúûüœæ'
/** A vowel said through the nose: no vowel follows, nor the same letter again. */
const NASAL = `(?![${VOWELS}hnm])`

const COMMON: Rule[] = [
  rule('[bpm]+', 'M'),
  rule('ph|[fv]+', 'F'),
  rule('l+', 'L'),
  rule('[aàáâãäåæ]', 'A'),
  rule('[eéèêë]', 'E'),
  rule('[iíìîïy]', 'I'),
  rule('[oóòôõ]', 'O'),
  rule('[öœ]', 'W'),
  rule('[uúùûü]', 'U'),
  rule('qu|\\p{L}', 'C'),
].map(([letters, shapes, after]) => [new RegExp(letters.source, 'u'), shapes, after])

/** How each language writes its sounds, before what they all share. */
const RULES: Record<string, Rule[]> = {
  fr: [
    rule('oin', 'UE'),
    rule('o[iîy]', 'UA'),
    rule('ou|où|oû', 'U'),
    rule('eau|au', 'O'),
    rule(`(?:ain|ein|in|im|un|yn)${NASAL}`, 'E'),
    rule(`(?:an|am|en|em)${NASAL}`, 'A'),
    rule(`(?:on|om)${NASAL}`, 'O'),
    rule('œu|oeu|eu', 'W'),
    rule('ai|ei', 'E'),
    rule('es?$', '', 2),
    rule('e', 'W'),
    rule('ch|j|g(?=[eiéè])', 'W'),
    rule('(?:s|t|d|x|z|ts|ds|p|nt)$', '', 1),
    rule('h', ''),
  ],
  en: [
    rule('ough|augh|aw|au|or', 'O'),
    rule('igh|i(?=[^aeiou]e)', 'AI'),
    rule('oo|ou(?=l)|ew|ue', 'U'),
    rule('ou|ow(?=[a-z])', 'AU'),
    rule('ow|oa|oe', 'O'),
    rule('oi|oy', 'OI'),
    rule('ee|ea|ie|ei', 'I'),
    rule('ai|ay|ey|a(?=[^aeiou]e)', 'EI'),
    rule('sh|ch|j|wh?|r', 'W'),
    rule('th', 'L'),
    rule('e$', '', 2),
    rule('ed$', 'C', 2),
    rule('u(?=[^aeiou]e)', 'U'),
    rule('u', 'W'),
    rule('h', ''),
  ],
  de: [
    rule('sch', 'W'),
    rule('ch', 'C'),
    rule('ei|ai|ey|ay', 'AI'),
    rule('ie', 'I'),
    rule('eu|äu', 'OI'),
    rule('au', 'AU'),
    rule('ä', 'E'),
    rule('w|pf', 'F'),
    rule('en$', 'C', 1),
    rule('h', '', 1),
  ],
  es: [
    rule('(?:qu|gu)(?=[eiéí])', 'C'),
    rule('ch', 'W'),
    rule('ll|y(?=[aeiou])', 'I'),
    rule('v', 'M'),
    rule('h', ''),
  ],
  it: [
    rule('gli', 'LI'),
    rule('gn', 'L'),
    rule('ch|gh', 'C'),
    rule('sci(?=[aou])|ci(?=[aou])|gi(?=[aou])|sc(?=[ei])|c(?=[ei])|g(?=[ei])', 'W'),
    rule('h', ''),
  ],
  nl: [
    rule('sch', 'C'),
    rule('oe', 'U'),
    rule('ij|ei', 'EI'),
    rule('ui', 'WI'),
    rule('ou|au', 'AU'),
    rule('eu', 'W'),
    rule('ie', 'I'),
    rule('aa', 'A'),
    rule('ee', 'E'),
    rule('oo', 'O'),
    rule('uu', 'U'),
    rule('en$', 'W', 1),
    rule('w', 'F'),
  ],
  pt: [
    rule('ão', 'AU'),
    rule('õe', 'OI'),
    rule('ou', 'O'),
    rule('ei', 'EI'),
    rule('ch|x|j|g(?=[eiéí])', 'W'),
    rule('lh|nh', 'L'),
    rule('(?:qu|gu)(?=[eiéí])', 'C'),
    rule('o$', 'U', 1),
    rule('e$', 'I', 1),
    rule('h', ''),
  ],
}

/** The shapes a word is said with, each with the share of the word it begins at. */
export const shapesOf = (word: string, language: string): [at: number, shape: ShapeName][] => {
  const letters = word.toLowerCase().replace(/[^\p{L}]/gu, '')
  const rules = [...(RULES[language] ?? []), ...COMMON]
  const shapes: [number, ShapeName][] = []
  for (let at = 0; at < letters.length; ) {
    const rest = letters.slice(at)
    const found = rules.find(([known, , after = 0]) => at >= after && known.test(rest))
    const length = found?.[0].exec(rest)?.[0].length || 1
    const said = [...(found?.[1] ?? '')] as ShapeName[]
    said.forEach((shape, index) =>
      shapes.push([(at + (length * index) / said.length) / letters.length, shape])
    )
    at += length
  }
  return shapes
}

/** What the mouth does through a story: the seconds it changes at, and the places in SHAPE_LIST. */
export type Lips = { at: number[]; shape: number[] }

const letterCount = (word: string) => word.replace(/[^\p{L}\p{N}]/gu, '').length

/**
 * The mouth of a page, from the second each of its words begins at. A word lasts to the next one
 * or, before a silence, about as long as its letters take at the pace of the page: then the mouth
 * closes. (Against the time ElevenLabs gives each letter, this is 0.04 s off.)
 */
export const lipsOf = (words: string[], starts: number[], language: string): Lips => {
  const lips: Lips = { at: [], shape: [] }
  const said = words.flatMap((word, index) => {
    const letters = letterCount(word)
    return letters && starts[index] !== undefined ? [{ word, letters, start: starts[index] }] : []
  })
  const gaps = said.map(({ start }, index) => (said[index + 1]?.start ?? Infinity) - start)
  const paces = said
    .map(({ letters }, index) => gaps[index] / (letters + 1))
    .filter(Number.isFinite)
    .sort((a, b) => a - b)
  const pace = 1.25 * (paces[Math.floor(paces.length * 0.4)] ?? 0.06)
  const add = (at: number, shape: ShapeName) => {
    lips.at.push(at)
    lips.shape.push(NAMES.indexOf(shape))
  }
  said.forEach(({ word, letters, start }, index) => {
    const length = Math.min(gaps[index], pace * (letters + 1.2))
    for (const [share, shape] of shapesOf(word, language)) add(start + share * length, shape)
    add(start + length, 'rest')
  })
  return lips
}
