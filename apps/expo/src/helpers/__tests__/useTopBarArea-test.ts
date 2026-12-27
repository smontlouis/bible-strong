import { isDuoTopBarPose } from '../useTopBarArea'

jest.mock('react-native', () => ({ Platform: { OS: 'ios' }, useWindowDimensions: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: jest.fn() }))

const openPortrait = { width: 669, height: 951, insetTop: 82 }

it('lets the header rise beside the status bar on an iPhone Duo open in portrait', () => {
  expect(isDuoTopBarPose({ hingeStatus: 'fullyOpen', ...openPortrait })).toBe(true)
  expect(isDuoTopBarPose({ hingeStatus: 'partiallyOpen', ...openPortrait })).toBe(true)
})

it('keeps the top safe area folded, in landscape and without a hinge', () => {
  expect(isDuoTopBarPose({ hingeStatus: 'closed', width: 466, height: 678, insetTop: 0 })).toBe(
    false
  )
  expect(isDuoTopBarPose({ hingeStatus: 'fullyOpen', width: 951, height: 669, insetTop: 0 })).toBe(
    false
  )
  expect(isDuoTopBarPose({ hingeStatus: undefined, ...openPortrait })).toBe(false)
})
