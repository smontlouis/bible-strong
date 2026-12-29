import { collectPassageCommentaries, getPassageCommentaryChapters } from '../passageCommentaries'

jest.mock('~i18n', () => ({
  __esModule: true,
  default: { language: 'fr' },
  getAppResourceLanguage: () => 'fr',
}))

const section = (id: string, rangeStartVerse: number, rangeEndVerse: number) => ({
  id,
  rangeStartVerse,
  rangeEndVerse,
  preview: id,
  content: id,
})

const collect = (chapter: number, verses: number[], sections: ReturnType<typeof section>[][]) => {
  const reader = { version: 'LSG', book: 39, chapter }
  const chapters = getPassageCommentaryChapters(reader, ['barnes:en'])
  return collectPassageCommentaries({
    reader,
    verses,
    chapters: chapters.map((item, index) => ({ ...item, sections: sections[index] ?? [] })),
  }).map(({ id, rangeStartVerse, rangeEndVerse }) => [id, rangeStartVerse, rangeEndVerse])
}

describe('passage commentaries', () => {
  it('reads the chapters of the commentary that hold the chapter of the Bible', () => {
    const reader = { version: 'LSG', book: 39, chapter: 3 }
    expect(
      getPassageCommentaryChapters(reader, ['barnes:en', 'unknown:en']).map(
        ({ chapter }) => chapter
      )
    ).toEqual([3, 4])
  })

  it('follows the text, and keeps the introduction of the chapter only', () => {
    expect(
      collect(
        3,
        [],
        [
          [section('b', 7, 12), section('intro', 0, 0), section('a', 1, 6)],
          [section('other intro', 0, 0), section('c', 5, 6)],
        ]
      )
    ).toEqual([
      ['intro', 0, 0],
      ['a', 1, 6],
      ['b', 7, 12],
      ['c', 23, 24],
    ])
  })

  it('keeps to the verses selected', () => {
    expect(collect(3, [23], [[section('a', 1, 6)], [section('c', 5, 6)]])).toEqual([['c', 23, 24]])
  })
})
