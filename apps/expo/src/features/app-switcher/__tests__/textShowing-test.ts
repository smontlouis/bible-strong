import { findTextLike, findTextShowing, getAskedVerse } from '../textShowing'
import type { BibleTab } from '~state/tabs'

jest.mock('~helpers/biblesDb', () => ({}))
jest.mock('~i18n', () => ({ __esModule: true, default: { t: (key: string) => key } }))
jest.mock('~helpers/bibleVersions', () => ({}))
jest.mock('~helpers/verseToReference', () => ({ __esModule: true, default: (key: string) => key }))
jest.mock('~helpers/generateUUID', () => ({ __esModule: true, default: () => 'new' }))

const asked = (version?: string) => ({ pathname: '/bible-view', params: { version } })

describe('findTextShowing', () => {
  const john = (id: string, chapter: number, data: Partial<BibleTab['data']> = {}) =>
    ({
      id,
      type: 'bible',
      data: {
        selectedVersion: 'LSG',
        selectedBook: { Numero: 43, Nom: 'Jean', Chapitres: 21 },
        selectedChapter: chapter,
        selectedVerse: 1,
        parallelVersions: [],
        ...data,
      },
    }) as unknown as BibleTab

  it('finds the text open on the chapter of the verse', () => {
    const texts = [john('five', 5), john('six', 6)]
    const link = john('link', 6, { focusVerses: [35] })
    const verse = getAskedVerse(link, asked('LSG'))
    expect(findTextShowing(texts, link, verse, asked('LSG'))).toEqual({ text: texts[1], verse: 35 })
  })

  it('finds none in another version, nor for another chapter', () => {
    const link = john('link', 6, { focusVerses: [35] })
    expect(findTextShowing([john('six', 6)], link, 35, asked('KJV'))).toBeUndefined()
    expect(findTextShowing([john('five', 5)], link, 35, asked('LSG'))).toBeUndefined()
  })

  it('goes by the version a page shows, not the one it was opened in', () => {
    const texts = [john('lsg', 6), john('s21', 6, { selectedVersion: 'S21' })]
    const shown = john('sheet', 6, { selectedVersion: 'S21', focusVerses: [35] })
    expect(findTextLike([texts[0]], shown)).toBeUndefined()
    expect(findTextLike(texts, shown)).toEqual({ text: texts[1], verse: 35 })
  })
})
