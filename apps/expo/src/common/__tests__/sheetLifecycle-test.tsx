import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { Sheet, SheetFlatList, SheetScrollView, type SheetRef } from '../sheet'
const mockNativeDismiss = jest.fn(() => Promise.resolve())
const mockNativePresent = jest.fn(() => Promise.resolve())
let mockNativeSheetProps: Record<string, (...args: never[]) => void> = {}

jest.mock('@sentry/react-native', () => ({ captureException: jest.fn() }))
jest.mock('react-native', () => ({
  FlatList: 'FlatList',
  Platform: { OS: 'ios' },
  ScrollView: 'ScrollView',
  SectionList: 'SectionList',
  TextInput: 'TextInput',
  useWindowDimensions: () => ({ width: 390, height: 844 }),
}))
jest.mock('~themes/ThemeProvider', () => ({
  useTheme: () => ({ colors: { reverse: '#fff', default: '#000' } }),
}))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}))
jest.mock('@shopify/flash-list', () => ({ FlashList: 'FlashList' }))
jest.mock('~common/Back', () => () => null)
jest.mock('~common/ui/Box', () => {
  const ReactModule = jest.requireActual<typeof React>('react')
  const Box = ReactModule.forwardRef(({ children }: React.PropsWithChildren, _ref) =>
    ReactModule.createElement('Box', {}, children)
  )
  return { __esModule: true, default: Box, TouchableBox: Box, FadingText: Box }
})
jest.mock('~common/ui/Icon', () => ({ FeatherIcon: () => null }))
jest.mock('~common/ui/Text', () => {
  const ReactModule = jest.requireActual<typeof React>('react')
  return {
    __esModule: true,
    default: ({ children }: React.PropsWithChildren) =>
      ReactModule.createElement('Text', {}, children),
  }
})

jest.mock('@lodev09/react-native-true-sheet', () => {
  const ReactModule = jest.requireActual<typeof React>('react')
  const TrueSheet = ReactModule.forwardRef(
    (props: Record<string, (...args: never[]) => void> & { children?: React.ReactNode }, ref) => {
      mockNativeSheetProps = props
      ReactModule.useImperativeHandle(ref, () => ({
        present: mockNativePresent,
        resize: jest.fn(() => Promise.resolve()),
        dismiss: mockNativeDismiss,
      }))
      return props.children
    }
  )

  return {
    TrueSheet,
    TrueSheetProvider: ({ children }: React.PropsWithChildren) => children,
  }
})

describe('Sheet lifecycle commands', () => {
  let renderer: ReactTestRenderer
  const sheetRef = React.createRef<SheetRef>()

  beforeEach(() => {
    mockNativeDismiss.mockClear()
    mockNativePresent.mockClear()
    mockNativeDismiss.mockResolvedValue(undefined)
    mockNativePresent.mockResolvedValue(undefined)
    ;(
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true
    act(() => {
      renderer = create(<Sheet ref={sheetRef} />)
    })
  })

  afterEach(() => {
    act(() => renderer.unmount())
  })

  it('forwards only the first dismiss while the sheet is closing', () => {
    act(() => mockNativeSheetProps.onDidPresent())
    act(() => {
      sheetRef.current?.dismiss()
      sheetRef.current?.dismiss()
    })

    expect(mockNativeDismiss).toHaveBeenCalledTimes(1)
  })

  it('does not dismiss after the native sheet started closing itself', () => {
    act(() => mockNativeSheetProps.onDidPresent())
    act(() => mockNativeSheetProps.onWillDismiss())
    act(() => sheetRef.current?.dismiss())

    expect(mockNativeDismiss).not.toHaveBeenCalled()
  })

  it('allows presenting again after the native present command rejects', async () => {
    mockNativePresent.mockRejectedValueOnce(new Error('No presenting view controller found'))

    act(() => sheetRef.current?.present())
    await act(async () => {})
    act(() => sheetRef.current?.present())

    expect(mockNativePresent).toHaveBeenCalledTimes(2)
  })

  it('allows dismissing again after the native dismiss command rejects', async () => {
    act(() => mockNativeSheetProps.onDidPresent())
    mockNativeDismiss.mockRejectedValueOnce(new Error('No sheet found with tag 42'))

    act(() => sheetRef.current?.dismiss())
    await act(async () => {})
    act(() => sheetRef.current?.dismiss())

    expect(mockNativeDismiss).toHaveBeenCalledTimes(2)
  })
  it('runs the action only once the native sheet has dismissed', () => {
    const action = jest.fn()
    act(() => mockNativeSheetProps.onDidPresent())
    act(() => sheetRef.current?.dismissThen(action))

    expect(mockNativeDismiss).toHaveBeenCalledTimes(1)
    expect(action).not.toHaveBeenCalled()

    act(() => mockNativeSheetProps.onDidDismiss())
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('runs the action at once when the sheet is already closed', () => {
    const action = jest.fn()
    act(() => sheetRef.current?.dismissThen(action))

    expect(mockNativeDismiss).not.toHaveBeenCalled()
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('waits for a dismissal already under way', () => {
    const action = jest.fn()
    act(() => mockNativeSheetProps.onDidPresent())
    act(() => mockNativeSheetProps.onWillDismiss())
    act(() => sheetRef.current?.dismissThen(action))

    expect(action).not.toHaveBeenCalled()
    act(() => mockNativeSheetProps.onDidDismiss())
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('runs the action when the native dismiss command rejects', async () => {
    const action = jest.fn()
    act(() => mockNativeSheetProps.onDidPresent())
    mockNativeDismiss.mockRejectedValueOnce(new Error('No sheet found with tag 42'))

    act(() => sheetRef.current?.dismissThen(action))
    await act(async () => {})

    expect(action).toHaveBeenCalledTimes(1)
  })
})

describe('Sheet scrollable', () => {
  type NativeProps = {
    scrollableRef?: React.RefObject<{ id: string } | null>
    style?: unknown
    footerOptions?: unknown
    scrollableOptions?: unknown
  }
  const nativeProps = () => mockNativeSheetProps as unknown as NativeProps
  const createNodeMock = (element: React.ReactElement<{ testID?: string }>) => ({
    id: element.props.testID ?? 'unknown',
  })
  let renderer: ReactTestRenderer

  beforeEach(() => {
    ;(
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true
  })

  afterEach(() => {
    act(() => renderer.unmount())
  })

  it('plugs the first vertical list of a sheet with fixed snap points', () => {
    act(() => {
      renderer = create(
        <Sheet snapPoints={[1]}>
          <SheetScrollView horizontal testID="chips" />
          <SheetFlatList testID="results" data={[]} renderItem={() => null} />
          <SheetScrollView testID="other" />
        </Sheet>,
        { createNodeMock }
      )
    })

    expect(nativeProps().scrollableRef?.current).toEqual({ id: 'results' })
    expect(nativeProps().style).toEqual({ flex: 1 })
    expect(nativeProps().scrollableOptions).toEqual({ contentInsetAdjustment: 'never' })
    expect(nativeProps().footerOptions).toEqual({ position: 'absolute' })
  })

  it('plugs the next list once the plugged one unmounts', () => {
    const renderSheet = (showResults: boolean) => (
      <Sheet snapPoints={[1]}>
        {showResults ? <SheetFlatList testID="results" data={[]} renderItem={() => null} /> : null}
        <SheetScrollView testID="other" />
      </Sheet>
    )
    act(() => {
      renderer = create(renderSheet(true), { createNodeMock })
    })
    expect(nativeProps().scrollableRef?.current).toEqual({ id: 'results' })

    act(() => renderer.update(renderSheet(false)))
    expect(nativeProps().scrollableRef?.current).toEqual({ id: 'other' })
  })

  it('prefers the list the caller passes', () => {
    const listRef = React.createRef<{ id: string }>()
    act(() => {
      renderer = create(
        <Sheet snapPoints={[0.75]} scrollableRef={listRef}>
          <SheetScrollView testID="inner" />
        </Sheet>,
        { createNodeMock }
      )
    })

    expect(nativeProps().scrollableRef).toBe(listRef)
  })

  it('leaves a sheet sized to its content unplugged', () => {
    act(() => {
      renderer = create(
        <Sheet>
          <SheetScrollView testID="content" />
        </Sheet>,
        { createNodeMock }
      )
    })

    expect(nativeProps().scrollableRef).toBeUndefined()
    expect(nativeProps().style).toBeUndefined()
  })
})
