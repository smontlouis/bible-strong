/* eslint-disable import/first */
const mockUseBookIntroduction = jest.fn()

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('~helpers/useLanguage', () => ({ __esModule: true, default: () => 'fr' }))
jest.mock('../useBookIntroduction', () => ({
  useBookIntroduction: (...args: unknown[]) => mockUseBookIntroduction(...args),
}))
jest.mock('~state/bibleTabRecipes', () => ({
  isBookIntroduction: (data: { bookIntro?: boolean; selectedChapter: number }) =>
    data.bookIntro === true && data.selectedChapter === 1,
}))
jest.mock('~features/study-assistant/resourceContext', () => ({
  bibleContext: (tab: { data: { selectedChapter: number } }) => ({
    key: 'bible',
    label: `chapter ${tab.data.selectedChapter}`,
  }),
}))

import { useBibleReadingContext } from '../useBibleReadingContext'

const document = {
  language: 'fr',
  lead: 'Une lettre.',
  who: { short: 'Paul' },
  forWhom: { short: 'Rome' },
  when: { short: 'Vers 57' },
  why: { short: 'Unir', text: 'Pour préparer sa visite.' },
  themes: [],
}

const tab = (bookIntro: boolean) =>
  ({
    id: 'bible-1',
    type: 'bible',
    data: {
      selectedBook: { Numero: 45, Nom: 'Romains', Chapitres: 16 },
      selectedChapter: 1,
      ...(bookIntro ? { bookIntro: true } : {}),
    },
  }) as never

describe('what Strobi knows of a Bible tab', () => {
  beforeEach(() => mockUseBookIntroduction.mockReset())

  it('carries the Book introduction the reader is on, once read (ADR-0121)', () => {
    mockUseBookIntroduction.mockReturnValue({ data: document })

    const context = useBibleReadingContext(tab(true))

    expect(mockUseBookIntroduction).toHaveBeenCalledWith(45, 'fr', true)
    expect(context.content).toContain('Introduction du livre de Romains :')
    expect(context.content).toContain('bookIntroduction.who Paul')
    expect(context).not.toHaveProperty('opening')
  })

  it('names the book alone while the introduction loads', () => {
    mockUseBookIntroduction.mockReturnValue({ data: undefined })
    expect(useBibleReadingContext(tab(true))).toEqual({ key: 'bible', label: 'chapter 1' })
  })

  it('leaves a chapter as it was, without reading any introduction', () => {
    mockUseBookIntroduction.mockReturnValue({ data: undefined })

    expect(useBibleReadingContext(tab(false))).toEqual({ key: 'bible', label: 'chapter 1' })
    expect(mockUseBookIntroduction).toHaveBeenCalledWith(45, 'fr', false)
  })
})
