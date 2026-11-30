import { bookIntroductionContext, bookReflectionContext } from '../bookReflectionContext'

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

describe('Strobi on a Book introduction (ADR-0121)', () => {
  const labels = { who: 'Who wrote it?', forWhom: 'For whom?', when: 'When?', why: 'Why?' }
  const { document } = view('en', 'To unite') as unknown as {
    document: Parameters<typeof bookIntroductionContext>[1]
  }

  it('carries the introduction the reader has in front of them, without a question', () => {
    const context = bookIntroductionContext({} as never, document, 'Romans', labels)

    expect(context).toMatchObject({ key: 'bible', label: 'Romains' })
    expect(context).not.toHaveProperty('opening')
    expect(context.content).toMatch(/^Introduction of the book of Romans:\nA letter\./)
    expect(context.content).toContain('Who wrote it? Paul')
    expect(context.content).toContain('Grace: A gift.')
    expect(context.content).not.toContain('Opening question')
    expect(context.content).not.toContain('What does grace change')
  })

  it('stays within what a reading context may carry', () => {
    const long = { ...document, lead: 'x'.repeat(20000) }
    expect(bookIntroductionContext({} as never, long, 'Romans', labels).content).toHaveLength(12000)
  })
})
