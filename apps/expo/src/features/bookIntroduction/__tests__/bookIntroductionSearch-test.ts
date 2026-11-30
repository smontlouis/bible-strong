/* eslint-disable import/first */
jest.mock('~features/bible/bibleRouteTab', () => ({
  createBibleRouteTab: (input: Record<string, unknown>) => ({
    id: 'bible-1',
    type: 'bible',
    title: 'Bible',
    isRemovable: true,
    data: { input },
  }),
}))

import { findBookIntroductions, getBookIntroductionSearchItem } from '../bookIntroductionSearch'

const english: Record<string, string> = {
  Jean: 'John',
  '1 Jean': '1 John',
  '2 Jean': '2 John',
  '3 Jean': '3 John',
  Genèse: 'Genesis',
  'Cantique des Cantiques': 'Song of Solomon',
}
const french = (key: string) => key
const inEnglish = (key: string) => english[key] ?? key
const numbers = (query: string, t = french) => findBookIntroductions(query, t).map(b => b.Numero)

describe('the Book introductions a query names (ADR-0121)', () => {
  it('offers the book named alone first, then a few others whose name holds it', () => {
    expect(numbers('Jean')).toEqual([43, 62, 63])
    expect(numbers('1 jean')).toEqual([62])
    expect(numbers('genese')).toEqual([1])
  })

  it('reads « introduction » or « intro » before or after the name', () => {
    expect(numbers('introduction Jean')[0]).toBe(43)
    expect(numbers('Jean introduction')[0]).toBe(43)
    expect(numbers('intro gen')).toEqual([1])
  })

  it('reads the name in the reading language and in French', () => {
    expect(numbers('John', inEnglish)[0]).toBe(43)
    expect(numbers('introduction Genesis', inEnglish)).toEqual([1])
    expect(numbers('Jean', inEnglish)[0]).toBe(43)
  })

  it('offers nothing for a reference, a lone letter, or the word introduction alone', () => {
    expect(numbers('Jean 3')).toEqual([])
    expect(numbers('j')).toEqual([])
    expect(numbers('introduction')).toEqual([])
    expect(numbers('')).toEqual([])
    expect(numbers('ean')).toEqual([])
  })

  it('reads the name from its beginning, not a word inside it', () => {
    expect(numbers('cantique')).toEqual([22])
    expect(numbers('des')).toEqual([])
    expect(numbers('song of', inEnglish)).toEqual([22])
    expect(numbers('of', inEnglish)).toEqual([])
    expect(numbers('solomon', inEnglish)).toEqual([])
    expect(numbers('2 jean')).toEqual([63])
  })

  it('opens the introduction, named as the reader names it, in the given version', () => {
    const john = findBookIntroductions('Jean', french)[0]!
    const item = getBookIntroductionSearchItem(john, 'NBS', french)

    expect(item).toMatchObject({
      id: 'book-introduction:43',
      type: 'passages',
      title: 'Jean · bookIntroduction.title',
      catalogResult: { type: 'passages', title: 'Jean · bookIntroduction.title' },
    })
    expect(item.catalogResult!.tab).not.toHaveProperty('id')
    expect(item.catalogResult!.tab).toMatchObject({
      title: 'Jean · bookIntroduction.title',
      data: { input: { version: 'NBS', book: john, chapter: 1, bookIntro: true } },
    })
  })
})
