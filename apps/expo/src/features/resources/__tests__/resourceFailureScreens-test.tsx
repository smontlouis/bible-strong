import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import DictionaryListScreen from '~features/dictionnary/DictionaryListScreen'
import LexiqueListScreen from '~features/lexique/LexiqueListScreen'
import NaveListScreen from '~features/nave/NaveListScreen'
jest.mock('expo-router', () => ({
  useNavigation: () => ({ goBack: jest.fn() }),
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
  useGlobalSearchParams: () => ({}),
  usePathname: () => '/',
}))
jest.mock('react-native', () => ({ Platform: { OS: 'web' } }))
jest.mock('~themes/ThemeProvider', () => ({
  useTheme: () => jest.requireActual('../../../../test/themeFixture').themeFixture,
}))

let mockIsOnline = true
let mockStrongAvailability: { status: 'available' | 'missing'; moduleId?: 'core' } = {
  status: 'available',
}

jest.mock('react-native-section-list-get-item-layout', () => () => jest.fn())
jest.mock('expo-file-system/legacy', () => ({}))
jest.mock('~i18n', () => ({ getLanguage: () => 'fr', getAppResourceLanguage: () => 'fr' }))
jest.mock('expo-sqlite', () => ({}))
jest.mock('@expo/vector-icons', () => ({ Feather: () => null }))
jest.mock('~common/ui/Icon', () => ({ FeatherIcon: () => null }))
jest.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryKey }: { queryKey: readonly unknown[] }) => ({
    data: queryKey.includes('dictionary-catalog')
      ? []
      : queryKey.includes('strong-lexicon')
        ? { availability: mockStrongAvailability, recoveries: [] }
        : { status: 'available' },
    error: undefined,
    isError: false,
    refetch: jest.fn(),
  }),
}))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('jotai/react', () => ({
  useAtom: () => [{ data: {} }, jest.fn()],
  useAtomValue: () => ({ DICTIONNAIRE: 'fr' }),
}))
jest.mock('~state/resourcesLanguage', () => ({
  resourcesLanguageAtom: {},
  useResourceLanguage: () => ['fr', jest.fn()],
}))
jest.mock('src/state/resourcesLanguage', () => ({ useResourceLanguage: () => ['fr', jest.fn()] }), {
  virtual: true,
})
jest.mock('~helpers/useLanguage', () => ({
  __esModule: true,
  default: () => 'fr',
  useAppResourceLanguage: () => 'fr',
}))
jest.mock('~helpers/useConnection', () => () => mockIsOnline)
jest.mock('~features/resources/resourceAccess', () => ({
  useResourceAccess: () => ({ dictionary: {}, nave: {}, strongLexicon: {} }),
}))
jest.mock('~features/resources/dictionaryAccess', () => ({
  getDefaultDictionaryWork: () => 'BDB',
}))
jest.mock('~features/lexique/useUtilities', () => ({
  useSearchValue: () => ({
    searchValue: '',
    debouncedSearchValue: '',
    setSearchValue: jest.fn(),
  }),
  useInfiniteResultsByLetterOrSearch: () => ({
    results: [],
    isLoading: false,
    error: 'NETWORK_OFFLINE',
    recoveries: ['retry'],
    retry: jest.fn(),
    fetchNextPage: jest.fn(),
    hasNextPage: false,
  }),
}))
jest.mock('~features/resources/ResourceUnavailableView', () => {
  const ReactModule = jest.requireActual<typeof React>('react')
  return (props: Record<string, unknown>) =>
    ReactModule.createElement('ResourceUnavailableView', props)
})
jest.mock('~common/ui/Box', () => {
  const ReactModule = jest.requireActual<typeof React>('react')
  return ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    ReactModule.createElement('Box', props, children)
})
jest.mock('~common/ui/FormSheetScreen', () => {
  const ReactModule = jest.requireActual<typeof React>('react')
  return ({ children }: React.PropsWithChildren) =>
    ReactModule.createElement('FormSheetScreen', null, children)
})
jest.mock('~common/Header', () => {
  const ReactModule = jest.requireActual<typeof React>('react')
  return (props: Record<string, unknown>) => ReactModule.createElement('Header', props)
})
jest.mock('~common/AlphabetList', () => () => null)
jest.mock('~common/Empty', () => () => null)
jest.mock('~common/FiltersHeader', () => () => null)
jest.mock('~common/Loading', () => () => null)
jest.mock('~common/SearchInput', () => () => null)
jest.mock('~common/ui/ListSection', () => ({ ListSectionTitle: () => null }))
jest.mock('~common/Link', () => () => null)
jest.mock('~common/ui/MenuView', () => ({ MenuView: () => null }), { virtual: true })
jest.mock('~common/ui/Icon', () => ({ FeatherIcon: () => null }))
jest.mock('~common/ui/SectionList', () => () => null)
jest.mock('~common/ui/Text', () => () => null)
jest.mock('~features/dictionnary/DictionnaireItem', () => () => null)
jest.mock('~features/lexique/LexiqueItem', () => () => null)
jest.mock('~features/nave/NaveItem', () => () => null)
jest.mock('~navigation/useCanGoBackInStack', () => ({ useCanGoBackInStack: () => false }))
jest.mock('~navigation/usePushRouteOnce', () => ({ usePushRouteOnce: () => jest.fn() }))
jest.mock('~features/app-switcher/utils/useResolveNewTabSelection', () => ({
  useResolveNewTabSelection: () => jest.fn(),
}))
jest.mock('~helpers/toast', () => ({ toast: jest.fn() }))

describe('resource failure list screens', () => {
  let renderer: ReactTestRenderer

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  afterEach(() => {
    act(() => renderer.unmount())
    mockIsOnline = true
    mockStrongAvailability = { status: 'available' }
  })

  it.each([
    ['Dictionary', <DictionaryListScreen key="dictionary" dictionaryAtom={{} as never} />],
    ['Lexique', <LexiqueListScreen key="lexique" />],
    ['Nave', <NaveListScreen key="nave" naveAtom={{} as never} />],
  ])('keeps %s network errors classified as offline', (_name, screen) => {
    act(() => {
      renderer = create(screen)
    })

    expect(
      renderer.root.find(node => String(node.type) === 'ResourceUnavailableView').props.failure
    ).toEqual({ cause: 'network-offline', recoveries: ['retry'] })
  })

  it('keeps the Lexique back button on the offline screen', () => {
    act(() => {
      renderer = create(<LexiqueListScreen hasBackButton />)
    })

    expect(renderer.root.find(node => String(node.type) === 'Header').props).toEqual(
      expect.objectContaining({ hasBackButton: true, title: 'Désolé...' })
    )
  })

  it('describes a missing Strong copy as an offline connection when offline', () => {
    mockIsOnline = false
    mockStrongAvailability = { status: 'missing', moduleId: 'core' }
    act(() => {
      renderer = create(<LexiqueListScreen />)
    })

    expect(
      renderer.root.find(node => String(node.type) === 'ResourceUnavailableView').props
    ).toEqual(
      expect.objectContaining({
        title: 'resource.strong.temporarilyUnavailable',
        failure: { cause: 'network-offline', recoveries: ['retry'] },
      })
    )
  })
})
