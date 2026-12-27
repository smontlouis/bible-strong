import type { CustomPlanRecipe } from '~common/types'
import {
  addPassages,
  composedRecipe,
  EMPTY_COMPOSITION,
  moveLine,
  ownDaysOf,
  removeLine,
  reorderLine,
  splitLine,
  toggleDayStart,
  withSpread,
  type Composition,
} from '../customPlan/composition'
import { buildCustomPlan, CUSTOM_PLAN_GENERATOR, getGeneratorData } from '../customPlan/customPlan'
import {
  defaultDraft,
  draftInVersion,
  draftRecipe,
  estimateDraft,
  recipeDraft,
  shortestPossibleDays,
  type CustomPlanDraft,
} from '../customPlan/customPlanDraft'
import { generatePlan } from '../customPlan/generator'
import { readyMadeComposition } from '../customPlan/readyMadeComposition'
import { parseTypedPassages } from '../customPlan/passageInput'
import {
  bookRange,
  chapterRange,
  decodePassages,
  encodePassages,
  type PassageRange,
} from '../customPlan/passages'
import { changedSelection, selectedRange, selectionOf } from '../customPlan/passageSelection'

// The part of a book needs no palette.
jest.mock('~themes/index', () => ({ __esModule: true, default: {}, themeNames: [] }))
jest.mock('../../../../i18n', () => ({ getLanguage: () => 'fr' }))

const PROTESTANT = Array.from({ length: 66 }, (_, index) => index + 1)
const NEW_TESTAMENT = PROTESTANT.slice(39)
const data = getGeneratorData()
const { words } = data
const [PSALMS, JOHN] = [19, 43]

const range = (
  book: number,
  startChapter: number,
  startVerse: number,
  endChapter: number,
  endVerse: number
): PassageRange => ({ book, startChapter, startVerse, endChapter, endVerse })

const list = (...ranges: PassageRange[]) => addPassages(EMPTY_COMPOSITION, ranges)
const ids = (composition: Composition) => composition.lines.map(line => line.id)
const psalms = (count: number) =>
  Array.from({ length: count }, (_, index) => chapterRange(words, PSALMS, index + 1))

describe('the passages a recipe keeps', () => {
  const days = [
    [chapterRange(words, PSALMS, 2, 4), range(JOHN, 3, 1, 3, 21)],
    [range(JOHN, 3, 16, 3, 16), range(24, 1, 4, 3, 5), range(24, 1, 1, 3, 5)],
    [chapterRange(words, 65, 1), chapterRange(words, PSALMS, 23)],
  ]

  it('writes them short and reads them back', () => {
    const text = encodePassages(words, days)
    expect(text).toBe('19.2-4,43.3:1-21;43.3:16,24.1:4-3:5,24.1:1-3:5;65.1,19.23')
    expect(decodePassages(words, text)).toEqual(days)
  })

  it('leaves out what no book has', () => {
    expect(decodePassages(words, '19.151,99.1,43.3:80,x;;43.21-30')).toEqual([
      [chapterRange(words, JOHN, 21)],
    ])
  })
})

describe('a composed plan', () => {
  const base = { ...defaultDraft('LSG', PROTESTANT, '2026-12-28'), composing: true }
  const lines = list(
    chapterRange(words, PSALMS, 2, 4),
    range(JOHN, 3, 1, 3, 21),
    chapterRange(words, PSALMS, 2)
  )
  const daysOf = (draft: CustomPlanDraft) =>
    buildCustomPlan('custom-a', draftRecipe(draft, 'fr', 'Plan')).sections[0].readingSlices.map(
      day =>
        day.slices.map(slice =>
          'chapters' in slice ? slice.chapters : 'verses' in slice && slice.verses
        )
    )

  it('reads one line a day, in the reader’s order, a passage as often as listed', () => {
    expect(daysOf({ ...base, composition: lines })).toEqual([['19|2-4'], ['43|3:1-21'], ['19|2']])
  })

  it('reads the days the reader cut', () => {
    const own = toggleDayStart(withSpread(lines, 'own'), lines.lines[1].id)
    expect(daysOf({ ...base, composition: own })).toEqual([['19|2-4', '43|3:1-21'], ['19|2']])
  })

  it('spreads the list over a number of days without losing a verse', () => {
    const composition = withSpread(list(bookRange(words, JOHN), range(45, 8, 18, 8, 39)), 'days')
    const recipe = draftRecipe({ ...base, composition, days: 30 }, 'fr', '')
    expect(recipe).toMatchObject({ books: [JOHN, 45], passages: '43.1-21,45.8:18-39', days: 30 })
    const plan = generatePlan(recipe, data)
    expect(plan.days).toHaveLength(30)
    const read = plan.days.flatMap(day => day.passages).reduce((n, p) => n + p.to - p.from + 1, 0)
    expect(read).toBe(words[JOHN].reduce((sum, chapter) => sum + chapter.length, 0) + 22)
  })

  it('comes back the same from the recipe that syncs', () => {
    for (const composition of [
      lines,
      toggleDayStart(withSpread(lines, 'own'), lines.lines[1].id),
      withSpread(lines, 'days'),
    ]) {
      const recipe = JSON.parse(
        JSON.stringify(draftRecipe({ ...base, composition, days: 3 }, 'fr', 'Plan'))
      ) as CustomPlanRecipe
      expect(recipe.generator).toBe(CUSTOM_PLAN_GENERATOR)
      const draft = recipeDraft(recipe, { startDate: '2026-12-28', defaultVersion: 'LSG' })
      expect(draft.composition.spread).toBe(composition.spread)
      expect(draftRecipe(draft, 'fr', 'Plan')).toEqual(recipe)
    }
  })

  it('adds the daily psalm to the reader’s passages', () => {
    const plan = generatePlan(
      draftRecipe({ ...base, composition: lines, dailyPsalm: true }, 'fr', ''),
      data
    )
    expect(plan.days[0].passages[0]).toMatchObject({ book: PSALMS, chapter: 2 })
    expect(plan.days[0].extras[0]).toMatchObject({ book: PSALMS, chapter: 1 })
  })

  it('offers enough days when one of the reader’s days is too long', () => {
    const draft = { ...base, composition: list(bookRange(words, PSALMS)) }
    expect(estimateDraft(draft, 'fr')?.verdict).toBe('impossible')
    const days = shortestPossibleDays(draft, 'fr')!
    expect(days).toBeGreaterThan(1)
    expect(days).toBeLessThan(6)
  })

  it('keeps what another Bible holds', () => {
    const draft = draftInVersion({ ...base, composition: lines }, 'POV', PROTESTANT, NEW_TESTAMENT)
    expect(draft.composition.lines).toHaveLength(1)
    expect(draft.composition.lines[0]).toMatchObject({ book: JOHN })
  })

  it('has nothing to estimate while the list is empty', () => {
    expect(estimateDraft(base, 'fr')).toBeUndefined()
  })
})

describe('the list a reader composes', () => {
  it('moves, cuts and removes lines', () => {
    const start = list(...psalms(4))
    expect(ids(moveLine(start, 4, { before: 2 }))).toEqual([1, 4, 2, 3])
    expect(ids(moveLine(start, 1, {}))).toEqual([2, 3, 4, 1])
    expect(ids(reorderLine(start, 1, 2))).toEqual([2, 3, 1, 4])
    expect(ids(reorderLine(start, 4, 0))).toEqual([4, 1, 2, 3])
    expect(ids(reorderLine(start, 2, 1))).toEqual([1, 2, 3, 4])
    expect(ids(removeLine(start, 2))).toEqual([1, 3, 4])
    const cut = splitLine(words, list(range(JOHN, 3, 16, 5, 9), psalms(1)[0]), 1)
    expect(cut.lines).toEqual([
      { id: 1, ...range(JOHN, 3, 16, 3, 36) },
      { id: 3, ...range(JOHN, 4, 1, 4, 54) },
      { id: 4, ...range(JOHN, 5, 1, 5, 9) },
      { id: 2, ...psalms(1)[0] },
    ])
  })

  it('keeps the reader’s days when a line leaves or comes', () => {
    // Days: 1 2 / 3 4.
    const own = [2, 4].reduce(toggleDayStart, withSpread(list(...psalms(4)), 'own'))
    const days = (composition: Composition) =>
      ownDaysOf(composition).map(day => day.map(line => line.id))
    expect(days(own)).toEqual([
      [1, 2],
      [3, 4],
    ])
    expect(days(removeLine(own, 3))).toEqual([[1, 2], [4]])
    expect(days(moveLine(own, 3, { before: 2 }))).toEqual([[1, 3, 2], [4]])
    expect(days(addPassages(own, psalms(1)))).toEqual([[1, 2], [3, 4], [5]])
    // Added while another way of sharing out was chosen, it does not join the last day.
    const later = addPassages(withSpread(own, 'each'), psalms(1))
    expect(days(withSpread(later, 'own'))).toEqual([[1, 2], [3, 4], [5]])
  })

  it('keeps a day to a line alone on it, wherever it moves', () => {
    const days = (composition: Composition) =>
      ownDaysOf(composition).map(day => day.map(line => line.id))
    const each = withSpread(list(...psalms(4)), 'own')
    expect(days(reorderLine(each, 1, 2))).toEqual([[2], [3], [1], [4]])
    expect(days(reorderLine(each, 4, 0))).toEqual([[4], [1], [2], [3]])
    expect(days(reorderLine(reorderLine(each, 1, 3), 1, 0))).toEqual([[1], [2], [3], [4]])
    // Days: 1 / 2 3 / 4. Between 2 and 3, line 4 joins their day.
    const own = toggleDayStart(each, 3)
    expect(days(moveLine(own, 4, { before: 3 }))).toEqual([[1], [2, 4, 3]])
    expect(days(moveLine(own, 1, {}))).toEqual([[2, 3], [4], [1]])
    // A line that shares its day joins the day it lands on.
    expect(days(moveLine(own, 3, {}))).toEqual([[1], [2], [4, 3]])
  })

  it.each(['canonical', 'chronological'] as const)('starts from the %s order', order => {
    const ready = readyMadeComposition(words, order, PROTESTANT)
    const { passages } = composedRecipe(words, ready, 365)
    const chapters = decodePassages(words, passages)
      .flat()
      .flatMap(({ book, startChapter, endChapter }) =>
        Array.from(
          { length: endChapter - startChapter + 1 },
          (_, i) => `${book}.${startChapter + i}`
        )
      )
    expect(new Set(chapters).size).toBe(1189)
    expect(chapters).toHaveLength(1189)
    // The recipe syncs with the account: it has to stay small.
    expect(passages.length).toBeLessThan(3000)
    expect(ready.groups).toHaveLength(order === 'canonical' ? 7 : 11)
  })

  it('moves a line to another period', () => {
    const ready = readyMadeComposition(words, 'canonical', PROTESTANT)
    const [genesis] = ready.lines
    const moved = moveLine(ready, genesis.id, { group: 4 })
    const john = moved.lines.findIndex(line => line.book === JOHN)
    expect(moved.lines[john + 1]).toEqual({ ...genesis, group: 4 })
  })
})

describe('a passage opened in the picker', () => {
  it.each([
    ['verses of two chapters', range(JOHN, 3, 16, 4, 9)],
    ['verses of one chapter', range(JOHN, 3, 1, 3, 21)],
    ['whole chapters', chapterRange(words, JOHN, 3, 4)],
  ])('stays as it is until a tap changes it: %s', (_, passage) => {
    const opened = selectionOf(words, passage)
    expect(selectedRange(words, opened)).toEqual(passage)
    const changed = changedSelection(opened, { chapters: { first: 5 }, inVerses: false })
    expect(selectedRange(words, changed)).toEqual(chapterRange(words, JOHN, 5))
  })
})

describe('the passages a reader types', () => {
  const NAMES: Record<number, string> = {
    8: 'Ruth',
    19: 'Psaumes',
    43: 'Jean',
    57: 'Philémon',
    62: '1 Jean',
    65: 'Jude',
  }
  const parse = (text: string, books = PROTESTANT) =>
    parseTypedPassages(text, { words, books, language: 'fr' }, book => NAMES[book] ?? '')
  const encoded = (text: string) =>
    parse(text).map(entry =>
      entry.range ? encodePassages(words, [[entry.range]]) : `?${entry.text}`
    )

  it.each([
    ['ps 2-4, jean 3.1-21', ['19.2-4', '43.3:1-21']],
    ['Psaume 2, 3, 4 ; Jn 3v16', ['19.2', '19.3', '19.4', '43.3:16']],
    ['Jean 3:16,18-20 ; 5', ['43.3:16', '43.3:18-20', '43.5']],
    ['jérémie 1:4-3:5', ['24.1:4-3:5']],
    ['1 jean 2, 1 co 13, 2 rois 24-25', ['62.2', '46.13', '12.24-25']],
    ['Ruth, jude 5, philémon', ['8.1-4', '65.1:5', '57.1']],
    ['jude 1-5, philémon 1', ['65.1:1-5', '57.1']],
    ['psau 23', ['19.23']],
    ['ps 23, blabla, jean 40, 12', ['19.23', '?blabla', '?jean 40', '43.12']],
    ['jean 1, 3 à 5, 6v2', ['43.1', '43.3-5', '43.6:2']],
    ['5', ['?5']],
    ['', []],
  ])('reads « %s »', (text, expected) => {
    expect(encoded(text)).toEqual(expected)
  })

  it.each([
    ['1. mose 3, 2. kor 5, 5. mose 1-2', ['1.3', '47.5', '5.1-2']],
    ['Joh 3,16-18; 2. Mose 4,5', ['43.3:16-18', '2.4:5']],
    ['joh 3,16.18, ps 23', ['43.3:16', '43.3:18', '19.23']],
    ['joh 3,16-4,9', ['43.3:16-4:9']],
    ['ps 2, 3, 4', ['19.2', '19.3', '19.4']],
  ])('reads « %s » in German', (text, expected) => {
    const read = parseTypedPassages(text, { words, books: PROTESTANT, language: 'de' }, () => '')
    expect(read.map(({ range: r }) => r && encodePassages(words, [[r]]))).toEqual(expected)
  })

  it('names nothing the plan’s Bible lacks', () => {
    expect(parse('ps 2, jean 3', NEW_TESTAMENT).map(entry => Boolean(entry.range))).toEqual([
      false,
      true,
    ])
  })
})
