import { twMerge } from '~common/ui/classNames'
import PageContent from '~common/ui/PageContent'
import React, { forwardRef } from 'react'
import * as Sentry from '@sentry/react-native'
import {
  FlatList,
  Platform,
  ScrollView,
  SectionList,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  type FlatListProps,
  type ScrollViewProps,
  type SectionListProps,
  type TextInputProps,
  type View,
  type ViewProps,
} from 'react-native'
import { TrueSheet, TrueSheetProvider, type TrueSheetProps } from '@lodev09/react-native-true-sheet'
import { FlashList, type FlashListProps, type FlashListRef } from '@shopify/flash-list'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import Back from '~common/Back'
import Box, { FadingText, type BoxProps, TouchableBox } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text, { type TextProps } from '~common/ui/Text'
import { useTheme } from '~themes/ThemeProvider'
import { WithoutWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'
import {
  SheetScrollableContext,
  useSheetScrollableRef,
  type RegisterSheetScrollable,
} from '~common/sheetScrollable'
// The app sizes its sheets by content or by fraction; TrueSheet's `peek` detent is left out.
export type SheetSnapPoint = Exclude<NonNullable<TrueSheetProps['detents']>[number], 'peek'>
export type SheetScrollableOptions = NonNullable<TrueSheetProps['scrollableOptions']>

type SheetContextValue = {
  footerHeight: number
  hasFooter: boolean
  setFooterHeight: React.Dispatch<React.SetStateAction<number>>
}

// Without a width, iOS gives a sheet the page-sheet size on iPad, which spreads across most of a
// landscape screen. Android and Web already stop TrueSheet at 640.
const IPAD_SHEET_MAX_WIDTH = Platform.OS === 'ios' && Platform.isPad ? 640 : undefined

const SheetContext = React.createContext<SheetContextValue>({
  footerHeight: 0,
  hasFooter: false,
  setFooterHeight: () => {},
})

const useSheetFooterInset = () => {
  const { footerHeight } = React.useContext(SheetContext)
  const insets = useSafeAreaInsets()

  return footerHeight + insets.bottom
}

export type SheetRef = {
  present: () => void
  presentAt: (snapPoint: SheetSnapPoint) => void
  resizeTo: (snapPoint: SheetSnapPoint) => void
  dismiss: () => void
  /**
   * Dismisses the sheet, then runs `action` once it is gone (at once when it is already closed).
   * Use it for anything that presents another screen: on iOS a route presented while the sheet
   * is still on screen or closing collides with it and leaves the app unresponsive.
   */
  dismissThen: (action: () => void) => void
  close: () => void
  forceClose: () => void
}

export type SheetFooterProps = BoxProps & {
  onLayout?: ViewProps['onLayout']
  style?: ViewProps['style']
}

export type SheetViewProps = BoxProps & {
  style?: ViewProps['style']
}

export type SheetHeaderProps = {
  title?: string
  subTitle?: string
  children?: React.ReactNode
  centerTitle?: boolean
  hasBackButton?: boolean
  leftComponent?: React.ReactNode
  onBackPress?: () => void
  rightComponent?: React.ReactNode
}

export type SheetItemProps = TextProps & {
  children: string
  tag?: string | number
  onPress: () => void
}

export type SheetProps = {
  /** Web-only viewport constraint for a reader-owned selection sheet. */
  webContainerBounds?: {
    left: number
    right: number
    bottom: number
    width: number
    height: number
  }
  children?: React.ReactNode
  accessibilityLabel?: string
  accessibilityDescription?: string
  snapPoints?: SheetSnapPoint[]
  initialSnapPoint?: SheetSnapPoint
  detached?: boolean
  detachedOffset?: number
  scrollableOptions?: SheetScrollableOptions
  /**
   * The list that scrolls in a sheet with fixed snap points, when the component rendering the
   * sheet renders it too (a `Sheet*` list or `useSheetScrollableRef` plugs itself otherwise).
   */
  scrollableRef?: React.RefObject<object | null>
  backdrop?: boolean
  backgroundColor?: string
  cornerRadius?: number
  maxWidth?: number
  draggable?: boolean
  header?: React.ReactElement | React.ComponentType<unknown>
  footer?: React.ComponentType<SheetFooterProps> | ((props: SheetFooterProps) => React.ReactNode)
  dismissible?: boolean
  onClose?: () => void
  onDismiss?: () => void
  onDismissStart?: () => void
  /** The sheet starts rising, before `onPresent` and `onOpenChange(true)`. */
  onPresentStart?: () => void
  onOpenChange?: (isOpen: boolean) => void
  onPresent?: () => void
}

const getDetents = (snapPoints?: SheetSnapPoint[]) => {
  if (snapPoints?.length) return snapPoints.slice(0, 3)
  return ['auto'] satisfies SheetSnapPoint[]
}

const findSnapPointIndex = (snapPoints: SheetSnapPoint[], snapPoint: SheetSnapPoint) => {
  if (snapPoint === 'auto') return snapPoints.indexOf('auto')

  let nearestIndex = 0
  let nearestDistance = Number.POSITIVE_INFINITY

  snapPoints.forEach((point, index) => {
    if (point === 'auto') return
    const distance = Math.abs(point - snapPoint)
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearestIndex = index
    }
  })

  return nearestIndex
}

const withFooterMargin = (style: ViewProps['style'], footerHeight: number) => [
  style,
  footerHeight ? { marginBottom: footerHeight } : null,
]

const getFooterMarginStyle = (footerHeight: number) =>
  footerHeight ? { marginBottom: footerHeight } : undefined

type SheetCommand = 'present' | 'presentAt' | 'resizeTo' | 'dismiss' | 'close' | 'forceClose'
type SheetLifecycleState = 'dismissed' | 'presenting' | 'presented' | 'dismissing'

const isExpectedNativeSheetLifecycleError = (error: unknown) => {
  if (!(error instanceof Error)) return false

  return (
    /No sheet found with tag \d+/.test(error.message) ||
    /TrueSheetView with tag \d+ not found/.test(error.message) ||
    error.message === 'No presenting view controller found'
  )
}

const runSheetCommand = (
  command: SheetCommand,
  action: () => Promise<void> | undefined,
  onFailure?: () => void
) => {
  try {
    const result = action()
    if (!result) {
      onFailure?.()
      return
    }

    void result.catch(error => {
      onFailure?.()
      if (isExpectedNativeSheetLifecycleError(error)) return

      Sentry.captureException(error, {
        tags: {
          component: 'Sheet',
          sheetCommand: command,
        },
      })
    })
  } catch (error) {
    onFailure?.()
    if (isExpectedNativeSheetLifecycleError(error)) return

    Sentry.captureException(error, {
      tags: {
        component: 'Sheet',
        sheetCommand: command,
      },
    })
  }
}

const fillStyle = { flex: 1 }
const sheetSideEdges = ['left', 'right'] as const
// Floats over the content and rises above the keyboard, as in TrueSheet 3. The content keeps
// clear of it with `footerHeight` (SheetView, Sheet* lists).
const footerOptions = { position: 'absolute' } as const

const SheetItem = ({ children, tag, onPress, ...props }: SheetItemProps) => (
  <TouchableBox
    className="border-continuous overflow-visible flex-row items-center justify-between p-[20px] border-separator"
    style={{ borderBottomWidth: StyleSheet.hairlineWidth }}
    accessibilityRole="button"
    onPress={onPress}
  >
    <Text {...props}>{children}</Text>
    {Boolean(tag) && (
      <Box className="overflow-hidden border-continuous ml-[10px] p-[3px] bg-light-grey rounded-[4px]">
        <Text className="text-[12px] text-grey" style={{ flexDirection: 'column-reverse' }}>
          {tag}
        </Text>
      </Box>
    )}
  </TouchableBox>
)

const Sheet = forwardRef<SheetRef, SheetProps>((props, ref) => {
  const {
    backdrop = true,
    backgroundColor,
    children,
    cornerRadius,
    detached,
    detachedOffset,
    dismissible = true,
    draggable = true,
    footer,
    header,
    initialSnapPoint,
    maxWidth,
    onClose,
    onDismiss,
    onDismissStart,
    onPresentStart,
    onOpenChange,
    onPresent,
    scrollableOptions,
    scrollableRef: providedScrollableRef,
    snapPoints,
  } = props
  const { height } = useWindowDimensions()
  const sheetRef = React.useRef<TrueSheet>(null)
  const lifecycleStateRef = React.useRef<SheetLifecycleState>('dismissed')
  const afterDismissRef = React.useRef<(() => void) | null>(null)
  const detents = getDetents(snapPoints)
  const initialDetentIndex = initialSnapPoint ? findSnapPointIndex(detents, initialSnapPoint) : 0
  const scrollable = !detents.includes('auto')
  const theme = useTheme()
  const [footerHeight, setFooterHeight] = React.useState(0)
  const hasFooter = Boolean(footer)
  const effectiveFooterHeight = hasFooter ? footerHeight : 0
  const scrollableRef = React.useRef<object | null>(null)
  // Lists in mount order: the first one is plugged, the next takes over when it unmounts.
  const scrollableCandidatesRef = React.useRef<{ owner: object; instance: object }[]>([])
  // TrueSheet reads `scrollableRef` when it re-renders: a list that mounts later (after loading,
  // or replacing an error view) re-renders the sheet so it gets plugged.
  const [, setScrollableVersion] = React.useState(0)

  const registerScrollable = React.useCallback<RegisterSheetScrollable>((owner, instance) => {
    const candidates = scrollableCandidatesRef.current
    const index = candidates.findIndex(candidate => candidate.owner === owner)
    if (instance && index >= 0) candidates[index] = { owner, instance }
    else if (instance) candidates.push({ owner, instance })
    else if (index >= 0) candidates.splice(index, 1)

    const next = candidates[0]?.instance ?? null
    if (next === scrollableRef.current) return
    scrollableRef.current = next
    setScrollableVersion(version => version + 1)
  }, [])

  // The lists pad for the footer themselves (see `footerHeight`); the sheet still keeps their
  // end above the keyboard.
  const resolvedScrollableOptions = React.useMemo<SheetScrollableOptions>(
    () => ({ contentInsetAdjustment: 'never', ...scrollableOptions }),
    [scrollableOptions]
  )

  const contextValue = React.useMemo(
    () => ({ footerHeight: effectiveFooterHeight, hasFooter, setFooterHeight }),
    [effectiveFooterHeight, hasFooter]
  )

  // The header and footer sit outside the content: they clear the side safe areas too.
  const renderedFooter = footer ? (
    <SafeAreaView edges={sheetSideEdges}>
      {React.createElement(footer as React.ComponentType<SheetFooterProps>)}
    </SafeAreaView>
  ) : undefined
  const renderedHeader = header ? (
    <SafeAreaView edges={sheetSideEdges}>
      {React.isValidElement(header) ? header : React.createElement(header)}
    </SafeAreaView>
  ) : undefined

  const runAfterDismiss = () => {
    const action = afterDismissRef.current
    afterDismissRef.current = null
    action?.()
  }

  React.useImperativeHandle(ref, () => {
    const present = (command: 'present' | 'presentAt', index: number) => {
      if (lifecycleStateRef.current !== 'dismissed') {
        return
      }
      const previousState = lifecycleStateRef.current
      lifecycleStateRef.current = 'presenting'
      runSheetCommand(
        command,
        () => sheetRef.current?.present(index),
        () => {
          lifecycleStateRef.current = previousState
        }
      )
    }
    const dismiss = (command: 'dismiss' | 'close' | 'forceClose') => {
      if (lifecycleStateRef.current === 'dismissed' || lifecycleStateRef.current === 'dismissing') {
        return
      }
      const previousState = lifecycleStateRef.current
      lifecycleStateRef.current = 'dismissing'
      runSheetCommand(
        command,
        () => sheetRef.current?.dismiss(),
        () => {
          lifecycleStateRef.current = previousState
          // The native sheet is not there to close: nothing stands in the action's way.
          runAfterDismiss()
        }
      )
    }

    return {
      present: () => present('present', initialDetentIndex),
      presentAt: snapPoint => present('presentAt', findSnapPointIndex(detents, snapPoint)),
      resizeTo: snapPoint =>
        runSheetCommand('resizeTo', () =>
          sheetRef.current?.resize(findSnapPointIndex(detents, snapPoint))
        ),
      dismiss: () => dismiss('dismiss'),
      dismissThen: action => {
        if (lifecycleStateRef.current === 'dismissed') {
          action()
          return
        }
        afterDismissRef.current = action
        dismiss('dismiss')
      },
      close: () => dismiss('close'),
      forceClose: () => dismiss('forceClose'),
    }
  }, [detents, initialDetentIndex])

  return (
    <SheetContext.Provider value={contextValue}>
      <SheetScrollableContext.Provider value={registerScrollable}>
        <TrueSheet
          ref={sheetRef}
          detents={detents}
          dismissible={dismissible}
          dimmed={backdrop}
          draggable={draggable}
          footer={renderedFooter}
          footerOptions={footerOptions}
          header={renderedHeader}
          grabber
          {...(Platform.OS === 'android'
            ? {
                grabberOptions: {
                  width: 38,
                  height: 5,
                  topMargin: 5,
                },
              }
            : undefined)}
          cornerRadius={cornerRadius}
          maxContentHeight={height}
          maxContentWidth={maxWidth ?? IPAD_SHEET_MAX_WIDTH}
          // Fixed detents: the content fills the sheet and its list scrolls (TrueSheet 3's
          // `scrollable`). `auto` sizes the sheet to its content.
          style={scrollable ? fillStyle : undefined}
          scrollableRef={
            scrollable
              ? ((providedScrollableRef ?? scrollableRef) as TrueSheetProps['scrollableRef'])
              : undefined
          }
          scrollableOptions={resolvedScrollableOptions}
          // No colour on iOS: the system glass shows the page through the sheet. Android has no glass.
          backgroundColor={
            backgroundColor ?? (Platform.OS === 'android' ? theme.colors.reverse : undefined)
          }
          detached={detached}
          detachedOffset={detachedOffset}
          onWillPresent={() => onPresentStart?.()}
          onDidPresent={() => {
            lifecycleStateRef.current = 'presented'
            onOpenChange?.(true)
            onPresent?.()
          }}
          onWillDismiss={() => {
            lifecycleStateRef.current = 'dismissing'
            onDismissStart?.()
          }}
          onDidDismiss={() => {
            lifecycleStateRef.current = 'dismissed'
            onOpenChange?.(false)
            onClose?.()
            onDismiss?.()
            runAfterDismiss()
          }}
        >
          <WithoutWorkspaceHeaderInset>
            {/* Only where the sheet itself runs under a side safe area: an iPhone Duo folded keeps
            its camera in a column on the side, and a full-width sheet reaches under it. */}
            <SafeAreaView edges={sheetSideEdges} style={scrollable ? fillStyle : undefined}>
              {children}
            </SafeAreaView>
          </WithoutWorkspaceHeaderInset>
        </TrueSheet>
      </SheetScrollableContext.Provider>
    </SheetContext.Provider>
  )
})
Sheet.displayName = 'Sheet'

const SheetFooter = ({ children, onLayout, style, ...props }: SheetFooterProps) => {
  const { hasFooter, setFooterHeight } = React.useContext(SheetContext)

  const handleLayout: NonNullable<ViewProps['onLayout']> = event => {
    if (hasFooter) {
      const nextHeight = Math.ceil(event.nativeEvent.layout.height)
      setFooterHeight(currentHeight => (currentHeight === nextHeight ? currentHeight : nextHeight))
    }
    onLayout?.(event)
  }

  return (
    <Box
      onLayout={handleLayout}
      // TrueSheet pads the footer for the bottom safe area itself.
      style={style}
      {...props}
      className={twMerge(
        'overflow-hidden border-continuous',
        twMerge('overflow-hidden border-continuous pt-[8px] pb-[8px] px-[20px]', props.className)
      )}
    >
      {children}
    </Box>
  )
}

const SheetHeader = ({
  title,
  subTitle,
  children,
  centerTitle,
  hasBackButton,
  leftComponent,
  onBackPress,
  rightComponent,
}: SheetHeaderProps) => (
  <Box
    className="border-continuous overflow-hidden border-separator"
    style={{ borderBottomWidth: StyleSheet.hairlineWidth }}
  >
    <PageContent>
      {(title || subTitle || hasBackButton || leftComponent || rightComponent) && (
        <Box className="overflow-hidden border-continuous min-h-[54px] flex-row items-center">
          {hasBackButton ? (
            <Back
              onCustomPress={onBackPress}
              style={{ width: 54, minHeight: 54, alignItems: 'center', justifyContent: 'center' }}
            >
              <FeatherIcon name="arrow-left" size={20} />
            </Back>
          ) : (
            leftComponent
          )}
          <Box
            className="overflow-hidden border-continuous flex-[1] justify-center"
            style={{
              paddingLeft: hasBackButton || leftComponent ? 0 : 20,
              paddingRight: rightComponent ? 0 : 20,
              alignItems: centerTitle ? 'center' : undefined,
            }}
          >
            {!!title && (
              <FadingText
                className="overflow-hidden border-continuous font-bold text-[16px]"
                accessibilityRole="header"
                numberOfLines={1}
                style={{ textAlign: centerTitle ? 'center' : 'left' }}
              >
                {title}
              </FadingText>
            )}
            {!!subTitle && (
              <Text
                className="text-[13px] text-grey"
                style={{ textAlign: centerTitle ? 'center' : 'left' }}
              >
                {subTitle}
              </Text>
            )}
          </Box>
          {rightComponent}
        </Box>
      )}
      {children}
    </PageContent>
  </Box>
)

const SheetView = forwardRef<View, SheetViewProps>(({ style, ...props }, ref) => {
  const { footerHeight } = React.useContext(SheetContext)

  return (
    <Box
      ref={ref}
      style={withFooterMargin(style, footerHeight)}
      {...props}
      className={twMerge(
        'overflow-hidden border-continuous',
        twMerge('overflow-hidden border-continuous', props.className)
      )}
    />
  )
})
SheetView.displayName = 'SheetView'

const SheetScrollView = forwardRef<ScrollView, ScrollViewProps>(
  ({ contentContainerStyle, ...props }, ref) => {
    const { footerHeight } = React.useContext(SheetContext)
    const scrollableRef = useSheetScrollableRef(ref, !props.horizontal)

    return (
      <ScrollView
        ref={scrollableRef}
        contentContainerStyle={withFooterMargin(contentContainerStyle, footerHeight)}
        {...props}
      />
    )
  }
)
SheetScrollView.displayName = 'SheetScrollView'

const SheetFlatList = <T,>({
  contentContainerStyle,
  ref,
  ...props
}: FlatListProps<T> & { ref?: React.Ref<FlatList<T>> }) => {
  const { footerHeight } = React.useContext(SheetContext)
  const scrollableRef = useSheetScrollableRef(ref, !props.horizontal)

  return (
    <FlatList
      ref={scrollableRef}
      contentContainerStyle={withFooterMargin(contentContainerStyle, footerHeight)}
      {...props}
    />
  )
}

const SheetSectionList = <ItemT, SectionT>({
  contentContainerStyle,
  ref,
  ...props
}: SectionListProps<ItemT, SectionT> & { ref?: React.Ref<SectionList<ItemT, SectionT>> }) => {
  const { footerHeight } = React.useContext(SheetContext)
  const scrollableRef = useSheetScrollableRef(ref, !props.horizontal)

  return (
    <SectionList
      ref={scrollableRef}
      contentContainerStyle={withFooterMargin(contentContainerStyle, footerHeight)}
      {...props}
    />
  )
}
const SheetTextInput = TextInput

const SheetFlashList = <T,>({
  estimatedItemSize: _estimatedItemSize,
  contentContainerStyle,
  ref,
  ...props
}: FlashListProps<T> & { estimatedItemSize?: number; ref?: React.Ref<FlashListRef<T>> }) => {
  const { footerHeight } = React.useContext(SheetContext)
  const scrollableRef = useSheetScrollableRef(ref, !props.horizontal)

  return (
    <FlashList
      ref={scrollableRef}
      contentContainerStyle={getFooterMarginStyle(footerHeight)}
      {...props}
    />
  )
}

type KeyboardState = { target?: number }

const useSheetInternal = () => ({
  animatedKeyboardState: {
    get: (): KeyboardState => ({}),
    set: (_value: KeyboardState | ((state: KeyboardState) => KeyboardState)) => {},
  },
})

export default Sheet

export {
  Sheet,
  SheetFlashList,
  SheetFlatList,
  SheetFooter,
  SheetHeader,
  SheetItem,
  TrueSheetProvider as SheetProvider,
  SheetScrollView,
  SheetSectionList,
  SheetTextInput,
  SheetView,
  useSheetFooterInset,
  useSheetInternal,
  useSheetScrollableRef,
}

export type {
  FlashListProps as SheetFlashListProps,
  FlatListProps as SheetFlatListProps,
  ScrollViewProps as SheetScrollViewProps,
  SectionListProps as SheetSectionListProps,
  TextInputProps as SheetTextInputProps,
}
