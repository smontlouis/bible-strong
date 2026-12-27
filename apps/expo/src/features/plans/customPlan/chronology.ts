/**
 * The chronological reading order of the plans a reader builds, chapter by chapter, set for
 * Bible Strong: each book is placed at the time of the events it tells or of its writing, the
 * parallel books (Kings and Chronicles, the Gospels) are interleaved, and a psalm whose title
 * names a circumstance is read with it. The other psalms join David's collection
 * (`PSALMS_OF_DAVID`). Never change an entry: a plan built on it is rebuilt from it on another
 * device. A new order is a new generator version: `CHRONOLOGICAL_ORDER` is version 1's,
 * `CHRONOLOGICAL_PERIODS` the one every new plan takes.
 */

/** A whole book, a range of chapters `[book, first, last]`, or David's other psalms. */
export type ChronologyEntry = number | readonly [number, number, number] | typeof PSALMS_OF_DAVID

export const PSALMS_OF_DAVID = 'psalms-of-david'

const ps = (...chapters: number[]) => chapters.map(chapter => [19, chapter, chapter] as const)

// prettier-ignore
export const CHRONOLOGICAL_ORDER: readonly ChronologyEntry[] = [
  // Origins and patriarchs
  [1, 1, 11], 18, [1, 12, 50],
  // Exodus and wilderness
  2, 3, 4, 5, ...ps(90),
  // Conquest and judges
  6, 7, 8, [13, 1, 9],
  // Samuel and Saul; David on the run
  [9, 1, 19], ...ps(59), [9, 20, 21], ...ps(34, 56), [9, 22, 22], ...ps(52, 57, 142),
  [9, 23, 23], ...ps(54), [9, 24, 31], [13, 10, 10],
  // David's reign
  [10, 1, 5], [13, 11, 12], [10, 6, 6], [13, 13, 16], ...ps(15, 24, 68, 96, 105, 106, 132),
  [10, 7, 7], [13, 17, 17], ...ps(2, 110), [10, 8, 10], [13, 18, 20],
  [10, 11, 12], ...ps(32, 51), [10, 13, 17], ...ps(3, 4, 55, 63), [10, 18, 21],
  [10, 22, 22], ...ps(18), [10, 23, 24], [13, 21, 22], ...ps(30), [13, 23, 28],
  PSALMS_OF_DAVID, [13, 29, 29],
  // Solomon
  [11, 1, 4], [14, 1, 1], 22, [20, 1, 24], [11, 5, 7], [14, 2, 4], [11, 8, 8], [14, 5, 7],
  ...ps(72, 127, 42, 43, 44, 45, 46, 47, 48, 49, 50, 73, 75, 76, 77, 78, 81, 82, 84, 87, 88),
  [11, 9, 10], [14, 8, 9], 21, [11, 11, 11],
  // Divided kingdom
  [11, 12, 14], [14, 10, 12], [11, 15, 16], [14, 13, 16], [11, 17, 22], [14, 17, 20],
  [12, 1, 8], [14, 21, 21], 31, [12, 9, 12], [14, 22, 24], 29,
  [12, 13, 14], [14, 25, 25], 32, 30, [12, 15, 15], [14, 26, 27], 28, [23, 1, 6], 33,
  [12, 16, 16], [14, 28, 28], [23, 7, 12], [12, 17, 17], 67, [23, 13, 35],
  [12, 18, 20], [14, 29, 32], [23, 36, 39], [20, 25, 31], [23, 40, 66],
  [12, 21, 21], [14, 33, 33], 34, [12, 22, 23], [14, 34, 35], 36,
  // Fall of Jerusalem and exile
  [24, 1, 20], 35, [12, 24, 24], [24, 21, 39], [26, 1, 24], [12, 25, 25], [14, 36, 36],
  [24, 40, 52], 25, 71, ...ps(74, 79, 80, 83, 89, 102, 137), [26, 25, 48], 27,
  // Return and restoration
  [15, 1, 3], ...ps(85, 107, 111, 112, 113, 114, 115, 116, 117, 118, 126), [15, 4, 4], 37,
  [38, 1, 8], [15, 5, 6], ...ps(91, 92, 93, 94, 95, 97, 98, 99, 100, 104), [38, 9, 14],
  17, 68, [15, 7, 10], ...ps(119), [16, 1, 11], [16, 12, 12],
  ...ps(120, 121, 123, 125, 128, 129, 130, 134, 135, 136, 146, 147, 148, 149, 150),
  [16, 13, 13], 39,
  // Between the Testaments (deuterocanonical books)
  69, 70, 72, 73,
  // Life of Jesus (a harmony by chapter)
  [42, 1, 1], [40, 1, 1], [42, 2, 2], [40, 2, 3], [41, 1, 1], [42, 3, 3], [40, 4, 4],
  [43, 1, 4], [42, 4, 5], [41, 2, 2], [43, 5, 5], [40, 5, 7], [42, 6, 6], [40, 8, 8],
  [42, 7, 7], [40, 11, 12], [41, 3, 3], [42, 8, 8], [41, 4, 4], [40, 13, 13], [41, 5, 5],
  [40, 9, 10], [41, 6, 6], [40, 14, 14], [42, 9, 9], [43, 6, 6], [40, 15, 15], [41, 7, 7],
  [40, 16, 16], [41, 8, 8], [40, 17, 17], [41, 9, 9], [40, 18, 18], [43, 7, 10],
  [42, 10, 17], [43, 11, 11], [42, 18, 18], [40, 19, 19], [41, 10, 10], [40, 20, 20],
  [42, 19, 19], [40, 21, 21], [41, 11, 11], [43, 12, 12], [40, 22, 22], [41, 12, 12],
  [42, 20, 20], [40, 23, 24], [41, 13, 13], [40, 25, 25], [42, 21, 21], [40, 26, 26],
  [41, 14, 14], [42, 22, 22], [43, 13, 17], [40, 27, 27], [41, 15, 15], [42, 23, 23],
  [43, 18, 19], [40, 28, 28], [41, 16, 16], [42, 24, 24], [43, 20, 21],
  // Early church and letters
  [44, 1, 12], 59, [44, 13, 14], 48, [44, 15, 18], 52, 53, [44, 19, 19], 46, [44, 20, 20],
  47, 45, [44, 21, 28], 49, 50, 51, 57, 54, 56, 60, 58, 55, 61, 65, 62, 63, 64, 66,
]

/** The periods of the current order; their names are `customPlan.periods.*`. */
export type ChronologyPeriod =
  | 'origins'
  | 'exodus'
  | 'judges'
  | 'saul'
  | 'david'
  | 'solomon'
  | 'kingdoms'
  | 'exile'
  | 'return'
  | 'between'
  | 'jesus'
  | 'church'

/**
 * The order since generator version 2, by period. Against version 1:
 * - Jeremiah, whose book does not follow time, is read by king: Josiah, Jehoiakim, Jehoiachin,
 *   Zedekiah, then after the fall. Chapters without a date stand with the reign they fit best;
 * - Ezekiel 1–24 comes before the fall of Jerusalem and Daniel 1–2 before the exile of Jehoiachin;
 *   Daniel 7–8, dated under Belshazzar, comes before chapter 5;
 * - David's psalms are read along his life instead of in one block, those with a circumstance in
 *   their title (Psalms 7 and 60 too) next to it. The others have no known date: theirs is a
 *   reading order, not a claim.
 * Each chapter of the canon is named once.
 */
// prettier-ignore
export const CHRONOLOGICAL_PERIODS: readonly {
  period: ChronologyPeriod
  entries: readonly ChronologyEntry[]
}[] = [
  { period: 'origins', entries: [[1, 1, 11], 18, [1, 12, 50]] },
  { period: 'exodus', entries: [2, 3, 4, 5, ...ps(90)] },
  { period: 'judges', entries: [6, 7, 8, [13, 1, 9]] },
  {
    period: 'saul',
    entries: [
      [9, 1, 17], ...ps(8, 19, 23, 29), [9, 18, 19], ...ps(59), [9, 20, 21], ...ps(34, 56),
      [9, 22, 22], ...ps(52, 57, 142), [9, 23, 23], ...ps(54), [9, 24, 24], ...ps(7, 17, 35),
      [9, 25, 26], ...ps(11, 12, 13, 14, 31, 64, 140, 141), [9, 27, 31], [13, 10, 10],
    ],
  },
  {
    period: 'david',
    entries: [
      [10, 1, 5], [13, 11, 12], ...ps(101, 122, 133),
      [10, 6, 6], [13, 13, 16], ...ps(15, 24, 68, 96, 105, 106, 132),
      [10, 7, 7], [13, 17, 17], ...ps(2, 110, 16, 22, 138),
      [10, 8, 10], [13, 18, 20], ...ps(60, 108, 9, 10, 20, 21, 33, 144),
      [10, 11, 12], ...ps(51, 32, 6, 38, 39, 103),
      [10, 13, 15], ...ps(3, 4, 5, 41, 55, 63), [10, 16, 17], ...ps(25, 26, 27, 28, 61, 62, 69, 70, 109, 143),
      [10, 18, 21], ...ps(40, 86, 124, 131), [10, 22, 22], ...ps(18), [10, 23, 24], [13, 21, 22], ...ps(30),
      [13, 23, 25], ...ps(1, 36, 37, 53, 58, 139), [13, 26, 28], ...ps(65, 66, 67, 71, 145), [13, 29, 29],
    ],
  },
  {
    period: 'solomon',
    entries: [
      [11, 1, 4], [14, 1, 1], ...ps(45, 72, 127), 22, [20, 1, 24],
      [11, 5, 7], [14, 2, 4], [11, 8, 8], [14, 5, 7],
      ...ps(42, 43, 44, 47, 49, 50, 73, 77, 78, 81, 82, 84, 88),
      [11, 9, 10], [14, 8, 9], 21, [11, 11, 11],
    ],
  },
  {
    period: 'kingdoms',
    entries: [
      [11, 12, 14], [14, 10, 12], [11, 15, 16], [14, 13, 16], [11, 17, 22], [14, 17, 20], ...ps(83),
      [12, 1, 8], [14, 21, 21], 31, [12, 9, 12], [14, 22, 24], 29,
      [12, 13, 14], [14, 25, 25], 32, 30, [12, 15, 15], [14, 26, 27], 28, [23, 1, 6], 33,
      [12, 16, 16], [14, 28, 28], [23, 7, 12], [12, 17, 17], ...ps(80), 67, [23, 13, 35],
      [12, 18, 20], [14, 29, 32], [23, 36, 39], ...ps(46, 48, 75, 76, 87), [20, 25, 31], [23, 40, 66],
      [12, 21, 21], [14, 33, 33], 34,
      // Josiah
      36, [24, 1, 6], [12, 22, 23], [14, 34, 35],
    ],
  },
  {
    period: 'exile',
    entries: [
      // Jehoiakim, then Jehoiachin
      [24, 7, 20], 35, [24, 25, 26], [24, 35, 36], [24, 45, 49], [27, 1, 2],
      [24, 22, 23], [12, 24, 24],
      // Zedekiah, while Ezekiel speaks to the first exiles
      [24, 24, 24], [24, 27, 29], [24, 50, 51], [26, 1, 24],
      [24, 21, 21], [24, 34, 34], [24, 37, 37], [24, 30, 33], [24, 38, 39],
      // The fall and after
      [12, 25, 25], [14, 36, 36], [24, 40, 44], [24, 52, 52], 25, 71, ...ps(74, 79, 89, 102, 137),
      [26, 25, 48], [27, 3, 4], [27, 7, 8], [27, 5, 6], [27, 9, 9],
    ],
  },
  {
    period: 'return',
    entries: [
      [15, 1, 3], ...ps(85, 107, 111, 112, 113, 114, 115, 116, 117, 118, 126), [27, 10, 12],
      [15, 4, 4], 37, [38, 1, 8], [15, 5, 6], ...ps(91, 92, 93, 94, 95, 97, 98, 99, 100, 104),
      [38, 9, 14], 17, 68, [15, 7, 10], ...ps(119), [16, 1, 12],
      ...ps(120, 121, 123, 125, 128, 129, 130, 134, 135, 136, 146, 147, 148, 149, 150),
      [16, 13, 13], 39,
    ],
  },
  { period: 'between', entries: [69, 70, 72, 73] },
  {
    // A harmony by chapter.
    period: 'jesus',
    entries: [
      [42, 1, 1], [40, 1, 1], [42, 2, 2], [40, 2, 3], [41, 1, 1], [42, 3, 3], [40, 4, 4],
      [43, 1, 4], [42, 4, 5], [41, 2, 2], [43, 5, 5], [40, 5, 7], [42, 6, 6], [40, 8, 8],
      [42, 7, 7], [40, 11, 12], [41, 3, 3], [42, 8, 8], [41, 4, 4], [40, 13, 13], [41, 5, 5],
      [40, 9, 10], [41, 6, 6], [40, 14, 14], [42, 9, 9], [43, 6, 6], [40, 15, 15], [41, 7, 7],
      [40, 16, 16], [41, 8, 8], [40, 17, 17], [41, 9, 9], [40, 18, 18], [43, 7, 10],
      [42, 10, 17], [43, 11, 11], [42, 18, 18], [40, 19, 19], [41, 10, 10], [40, 20, 20],
      [42, 19, 19], [40, 21, 21], [41, 11, 11], [43, 12, 12], [40, 22, 22], [41, 12, 12],
      [42, 20, 20], [40, 23, 24], [41, 13, 13], [40, 25, 25], [42, 21, 21], [40, 26, 26],
      [41, 14, 14], [42, 22, 22], [43, 13, 17], [40, 27, 27], [41, 15, 15], [42, 23, 23],
      [43, 18, 19], [40, 28, 28], [41, 16, 16], [42, 24, 24], [43, 20, 21],
    ],
  },
  {
    period: 'church',
    entries: [
      [44, 1, 12], 59, [44, 13, 14], 48, [44, 15, 18], 52, 53, [44, 19, 19], 46, [44, 20, 20],
      47, 45, [44, 21, 28], 49, 50, 51, 57, 54, 56, 60, 58, 55, 61, 65, 62, 63, 64, 66,
    ],
  },
]

/** The chronological order a recipe reads, by its generator version. */
export const chronologicalOrder = (generator: number): readonly ChronologyEntry[] =>
  generator < 2 ? CHRONOLOGICAL_ORDER : CHRONOLOGICAL_PERIODS.flatMap(({ entries }) => entries)
