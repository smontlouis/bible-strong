import type { ReactElement } from 'react'
import { HistoryEntryLink, useHistoryEntryText } from '../HistoryEntry'
import type { HistoryVerseItem } from '../historyModel'

jest.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({ user: { bible: { studies: {}, notes: {} } } }),
}))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('~common/Link', () => ({ __esModule: true, default: 'Link' }))
jest.mock('~common/ui/IconTile', () => ({ __esModule: true, default: 'IconTile' }))
jest.mock('~features/search/shared/SearchTypeIcon', () => ({
  __esModule: true,
  default: 'SearchTypeIcon',
}))
jest.mock('~helpers/formatVerseContent', () => ({
  __esModule: true,
  default: ([verse]: { Livre: number; Chapitre: number }[]) => ({
    title: `${verse.Livre} ${verse.Chapitre}:1`,
  }),
}))
jest.mock('~themes/ThemeProvider', () => ({ useTheme: () => ({ colors: {} }) }))

const reading = (overrides: Partial<HistoryVerseItem> = {}): HistoryVerseItem => ({
  id: 'reading',
  schemaVersion: 2,
  type: 'verse',
  book: 43,
  chapter: 1,
  verse: 1,
  version: 'LSG',
  date: 1,
  ...overrides,
})

const linkParams = (item: HistoryVerseItem) =>
  (HistoryEntryLink({ item, children: null }) as ReactElement<{ params: Record<string, unknown> }>)
    .props.params

describe('a reading in the History', () => {
  it('names a Book introduction as the reader does, and reopens it (ADR-0121)', () => {
    const introduction = reading({ bookIntro: true })

    expect(useHistoryEntryText(introduction)).toEqual({
      title: 'Jean · bookIntroduction.title',
      subtitle: 'LSG',
    })
    expect(linkParams(introduction)).toEqual(
      expect.objectContaining({ chapter: 1, version: 'LSG', bookIntro: true })
    )
  })

  it('names and reopens a chapter as before', () => {
    const chapter = reading({ chapter: 3, verse: 16 })

    expect(useHistoryEntryText(chapter).title).not.toContain('bookIntroduction.title')
    expect(linkParams(chapter)).not.toHaveProperty('bookIntro')
    expect(linkParams(chapter)).toEqual(expect.objectContaining({ chapter: 3, verse: 16 }))
  })
})
