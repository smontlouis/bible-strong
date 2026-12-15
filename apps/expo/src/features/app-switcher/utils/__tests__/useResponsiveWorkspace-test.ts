import { isResponsiveWorkspace } from '../useResponsiveWorkspace'

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  useWindowDimensions: jest.fn(),
}))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ left: 0 }) }))

describe('isResponsiveWorkspace', () => {
  it('gives the tablet layout to an iPhone Duo open, in portrait and landscape', () => {
    expect(isResponsiveWorkspace({ width: 669, height: 951 })).toBe(true)
    expect(isResponsiveWorkspace({ width: 951, height: 669 })).toBe(true)
  })

  it('keeps the phone layout for an iPhone Duo folded, in portrait and landscape', () => {
    expect(isResponsiveWorkspace({ width: 466, height: 678 })).toBe(false)
    expect(isResponsiveWorkspace({ width: 678, height: 466 })).toBe(false)
  })

  it('keeps the phone layout for a phone in portrait and gives a landscape iPhone the tablet one', () => {
    expect(isResponsiveWorkspace({ width: 402, height: 874 })).toBe(false)
    expect(isResponsiveWorkspace({ width: 874, height: 402 })).toBe(true)
  })
})
