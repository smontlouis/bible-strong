import { bookReflectionContext } from '../bookReflectionContext'

jest.mock('~features/study-assistant/resourceContext', () => ({
  bibleContext: () => ({ key: 'bible', label: 'Romains' }),
}))

const view = (language: 'fr' | 'en', why: string) =>
  ({
    status: 'ready',
    bookName: language === 'fr' ? 'Romains' : 'Romans',
    labels: { who: 'Who wrote it?', forWhom: 'For whom?', when: 'When?', why: 'Why?' },
    document: {
      language,
      reflection: 'What does grace change for you?',
      lead: 'A letter.',
      who: { short: 'Paul' },
      forWhom: { short: 'Rome' },
      when: { short: 'Around 57' },
      why: { short: why, text: 'To prepare his visit.' },
      themes: [{ title: 'Grace', text: 'A gift.' }],
    },
  }) as never

describe('the conversation of « Pour méditer »', () => {
  it('writes English colons without a space, French ones with', () => {
    const english = bookReflectionContext({} as never, view('en', 'To unite'))!.content!
    expect(english).toContain('Opening question Strobi asked the reader: What does grace')
    expect(english).toContain('Introduction of the book of Romans:')
    expect(english).toContain('Grace: A gift.')
    expect(english).not.toMatch(/ :/)
    const french = bookReflectionContext({} as never, view('fr', 'Unir'))!.content!
    expect(french).toContain('Introduction du livre de Romains :')
    expect(french).toContain('Grace : A gift.')
  })

  it('ends the short answer with one full stop', () => {
    expect(bookReflectionContext({} as never, view('en', 'To unite.'))!.content).toContain(
      'Why? To unite. To prepare his visit.'
    )
    expect(bookReflectionContext({} as never, view('en', 'To unite'))!.content).toContain(
      'Why? To unite. To prepare his visit.'
    )
    expect(bookReflectionContext({} as never, view('en', 'Why not?'))!.content).toContain(
      'Why? Why not? To prepare'
    )
  })
})
