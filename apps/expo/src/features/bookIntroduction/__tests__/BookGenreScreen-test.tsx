import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'

import { ResourceAccessError } from '~features/resources/resourceAccessError'

type Query = {
  data?: unknown
  error?: unknown
  isPending: boolean
  isError: boolean
  isFetching: boolean
  refetch: jest.Mock
}

let mockParams: Record<string, string> = {}
let mockQuery: Query
const mockPush = jest.fn()

const host = (name: string) => {
  const ReactModule = jest.requireActual<typeof React>('react')
  return ({ children, ...props }: { children?: React.ReactNode }) =>
    ReactModule.createElement(name, props, children)
}

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ push: mockPush }),
}))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('~helpers/bibleVersions', () => ({ versions: { LSG: {}, KJV: {}, NBS: {} } }))
jest.mock('~helpers/useLanguage', () => ({ __esModule: true, default: () => 'fr' }))
jest.mock('~helpers/constants', () => ({ IS_FORM_SHEET: false }))
jest.mock('~navigation/useCanGoBackInStack', () => ({ useCanGoBackInStack: () => true }))
jest.mock('~features/bible/publicBibleRoutes', () => ({
  buildPublicBiblePath: ({ version, book }: { version: string; book: { Numero: number } }) =>
    `/bible/${version.toLowerCase()}/${book.Numero}/introduction`,
}))
jest.mock('../useBookIntroduction', () => ({ useBookIntroduction: () => mockQuery }))
jest.mock('~common/Header', () => host('Header'))
jest.mock('~common/Loading', () => host('Loading'))
jest.mock('~common/ui/Box', () => ({
  __esModule: true,
  default: host('Box'),
  TouchableBox: host('TouchableBox'),
  VStack: host('VStack'),
  usePageBottomInset: () => 0,
}))
jest.mock('~common/ui/FormSheetScreen', () => host('FormSheetScreen'))
jest.mock('~common/ui/Icon', () => ({ FeatherIcon: host('FeatherIcon') }))
jest.mock('~common/ui/ListSection', () => ({ ListSectionTitle: host('ListSectionTitle') }))
jest.mock('~common/ui/Paragraph', () => host('Paragraph'))
jest.mock('~common/ui/ScrollView', () => host('ScrollView'))
jest.mock('~common/ui/StudySection', () => ({
  STUDY_CARD_INSET: 0,
  StudyCardBody: host('StudyCardBody'),
  StudyRowsCard: host('StudyRowsCard'),
}))
jest.mock('~common/ui/Text', () => host('Text'))
jest.mock('~features/resources/ResourceUnavailableView', () => host('ResourceUnavailableView'))

// eslint-disable-next-line import/first
import BookGenreScreen, { resolveBookGenreVersion } from '../BookGenreScreen'

const query = (state: Partial<Query>): Query => ({
  isPending: false,
  isError: false,
  isFetching: false,
  refetch: jest.fn(async () => undefined),
  ...state,
})

const genre = {
  name: 'Lettre de Paul',
  lead: 'Une lettre.',
  read: ['Lire d’un trait.'],
  books: [45, 46],
}

describe('the page of a book genre', () => {
  let renderer: ReactTestRenderer | undefined

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  beforeEach(() => {
    mockParams = { book: '45' }
    mockPush.mockClear()
  })

  afterEach(() => {
    act(() => renderer?.unmount())
  })

  const render = () =>
    act(() => {
      renderer = create(<BookGenreScreen />)
    })
  const unavailable = () =>
    renderer!.root.findAll(node => String(node.type) === 'ResourceUnavailableView')

  it('opens the introductions in the Bible named, if the app knows it', () => {
    expect(resolveBookGenreVersion('NBS', 'fr')).toBe('NBS')
    expect(resolveBookGenreVersion('UNKNOWN', 'fr')).toBe('LSG')
    expect(resolveBookGenreVersion(undefined, 'en')).toBe('KJV')
  })

  it('opens a book of the genre in the default Bible when the address names an unknown one', () => {
    mockParams = { book: '45', version: 'UNKNOWN' }
    mockQuery = query({ data: { genre } })
    render()
    const rows = renderer!.root.findAll(node => String(node.type) === 'TouchableBox')
    expect(() => act(() => rows[1]!.props.onPress())).not.toThrow()
    expect(mockPush).toHaveBeenCalledWith('/bible/lsg/46/introduction')
  })

  it('shows the page loading while a failed genre is read again', () => {
    mockQuery = query({ isPending: true })
    render()
    expect(renderer!.root.findAll(node => String(node.type) === 'Loading')).toHaveLength(1)

    mockQuery = query({ isError: true, isFetching: true, error: new Error('offline') })
    render()
    expect(renderer!.root.findAll(node => String(node.type) === 'Loading')).toHaveLength(1)
  })

  it('offers to read a genre that failed to load again, offline included', () => {
    mockQuery = query({
      isError: true,
      error: new ResourceAccessError('NETWORK_OFFLINE'),
    })
    render()
    const [view] = unavailable()
    expect(view!.props.title).toBe('bookGenre.unavailable')
    expect(view!.props.failure).toEqual(
      expect.objectContaining({
        cause: 'network-offline',
        recoveries: expect.arrayContaining(['retry']),
      })
    )
    act(() => view!.props.onRetry())
    expect(mockQuery.refetch).toHaveBeenCalled()
  })

  it('says the genre is not found only when the book has none', () => {
    mockQuery = query({ data: null })
    render()
    const [view] = unavailable()
    expect(view!.props.title).toBe('bookGenre.missing')
    expect(view!.props.onRetry).toBeUndefined()
  })
})
