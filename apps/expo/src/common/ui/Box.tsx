import { motify, MotiTransitionProp, StyleValueWithReplacedTransforms } from '@alloc/moti'
import { useTopBarArea } from '~helpers/useTopBarArea'
import { ImageStyle } from 'expo-image'
import React, { createContext, useContext } from 'react'
import { Platform, TextStyle, TouchableOpacity, View, ViewStyle } from 'react-native'
import { twMerge } from '~common/ui/classNames'

import Animated, {
  AnimatedProps,
  ComplexAnimationBuilder,
  Easing,
  EntryExitAnimationFunction,
  LayoutAnimationConfig,
  LinearTransition,
  withDelay,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useBottomBarHeightInTab } from '~features/app-switcher/context/TabContext'
import { useResponsiveWorkspace } from '~features/app-switcher/utils/useResponsiveWorkspace'
import { WithoutWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'
import { usePageOverSheet } from '~navigation/sheetPresentation'
import Text, { AnimatedText, TextProps } from './Text'

export type BoxProps = React.ComponentPropsWithRef<typeof View> & {
  className?: string
  as?: React.ElementType
  /** React Native Web data attributes, omitted from native views. */
  dataSet?: Record<string, string>
}

const Box = ({ as: Component = View, className, style, dataSet, ...props }: BoxProps) => {
  return (
    <Component
      {...props}
      {...(dataSet && Platform.OS === 'web' ? { dataSet } : {})}
      className={className}
      style={style}
    />
  )
}

export const HStack = ({ className, ...props }: BoxProps) => (
  <Box {...props} className={twMerge('flex-row', className)} />
)

export const VStack = ({ className, ...props }: BoxProps) => (
  <Box {...props} className={twMerge('flex-col', className)} />
)

/**
 * The space a page's scroll content keeps at its end so that its last item clears the home
 * indicator and, in a tab, the bottom tab bar. Provided by SafeAreaBox (0 when the page reserves
 * its bottom); read above it, in the component that renders the page container, it is the same
 * home indicator and tab bar height.
 */
const PageBottomInsetContext = createContext<number | null>(null)

export const usePageBottomInset = () => {
  const { bottomBarHeight } = useBottomBarHeightInTab()
  return useContext(PageBottomInsetContext) ?? bottomBarHeight
}

/**
 * Set by the container that clears the right safe area (a landscape iPhone's camera), so the
 * containers nested in it do not clear it again.
 */
const RightInsetClearedContext = createContext(false)

/** Read the right safe area left to clear, and mark it cleared for the children. */
export const useRightInsetToClear = () => {
  const insets = useSafeAreaInsets()
  return useContext(RightInsetClearedContext) ? 0 : insets.right
}

/**
 * Read the left safe area left to clear. Wide, the workspace sidebar covers it; narrow, nothing
 * does, and an iPhone Duo folded in landscape keeps its camera in a column on the left.
 */
export const useLeftInsetToClear = () => {
  const insets = useSafeAreaInsets()
  const isWide = useResponsiveWorkspace()
  return useContext(RightInsetClearedContext) || isWide ? 0 : insets.left
}

export const RightInsetCleared = ({ children }: { children: React.ReactNode }) => (
  <RightInsetClearedContext.Provider value>{children}</RightInsetClearedContext.Provider>
)

// Room above a sheet's content for its grabber.
const SHEET_GRABBER_ROOM = 8

export const SafeAreaBox = ({
  isPadding = true,
  reserveBottom = false,
  className,
  style,
  children,
  ...props
}: BoxProps & {
  isPadding?: boolean
  /**
   * Keep the page above the home indicator and the tab bar. Only for a page with fixed content
   * at its bottom (a form, a toolbar, an editor): a page that scrolls runs to the bottom edge and
   * its scroll view pads its own content with usePageBottomInset().
   */
  reserveBottom?: boolean
}) => {
  const insets = useSafeAreaInsets()
  const rightInset = useRightInsetToClear()
  const leftInset = useLeftInsetToClear()
  const { bottomBarHeight } = useBottomBarHeightInTab()
  // A page opened over a sheet is a sheet itself on iOS (sheetPresentation): room for its grabber
  // rather than the status bar, the home indicator rather than the tab bar.
  const overSheet = usePageOverSheet()
  // On an iPhone Duo open in portrait, the page's header row rises beside the status bar.
  const topBar = useTopBarArea()
  const topSpace = overSheet ? SHEET_GRABBER_ROOM : topBar.top
  const bottomSpace = overSheet || !isPadding ? insets.bottom : bottomBarHeight
  // A sheet clears its own side safe areas (ModalRouteFrame).
  const leftSpace = overSheet ? 0 : leftInset
  const page = (
    <Box
      {...props}
      // Never flattened: in a sheet, iOS stretches a scroll view that is the screen's direct child
      // over the whole sheet, header included.
      collapsable={false}
      style={[
        // The right inset clears a landscape iPhone's camera; the workspace sidebar covers the left.
        isPadding
          ? {
              paddingTop: topSpace,
              paddingRight: rightInset,
              paddingLeft: leftSpace,
              paddingBottom: reserveBottom ? bottomSpace : 0,
            }
          : {
              marginTop: topSpace,
              marginRight: rightInset,
              marginLeft: leftSpace,
              marginBottom: reserveBottom ? bottomSpace : 0,
            },
        style,
      ]}
      className={twMerge('flex-1 bg-reverse overflow-hidden border-continuous', className)}
    >
      <PageBottomInsetContext.Provider value={reserveBottom ? 0 : bottomSpace}>
        <RightInsetCleared>{children}</RightInsetCleared>
      </PageBottomInsetContext.Provider>
    </Box>
  )
  // Sheets open away from the sidebar button of a wide workspace.
  return overSheet ? <WithoutWorkspaceHeaderInset>{page}</WithoutWorkspaceHeaderInset> : page
}

export const AnimatedSafeAreaBox = ({
  style,
  ...props
}: AnimatedProps<Omit<BoxProps, 'key' | 'ref'>> & {
  ref?: React.Ref<View>
  hasBottomTabBar?: boolean
}) => {
  const insets = useSafeAreaInsets()
  return (
    <AnimatedBox
      {...props}
      style={[{ paddingTop: insets.top, paddingBottom: insets.bottom }, style]}
    />
  )
}

// React Native's 0.2 all but hides a large surface under the finger: a press only dims it.
const PRESSED_OPACITY = 0.6

export const TouchableBox = ({
  as: _as,
  ...props
}: BoxProps & Omit<React.ComponentPropsWithRef<typeof TouchableOpacity>, keyof BoxProps>) => (
  <Box
    as={TouchableOpacity}
    accessibilityRole="button"
    activeOpacity={PRESSED_OPACITY}
    {...props}
  />
)

export const AnimatedBox = Animated.createAnimatedComponent(Box)
export const AnimatedHStack = Animated.createAnimatedComponent(HStack)
export const AnimatedVStack = Animated.createAnimatedComponent(VStack)
export const AnimatedTouchableBox = Animated.createAnimatedComponent(TouchableBox)

export const MotiTouchableBox = motify(TouchableBox)()
export const MotiBox = motify(Box)()
export const MotiHStack = motify(HStack)()
export const MotiVStack = motify(VStack)()
export const MotiText = motify(Text)()

export const motiTransition: {
  transition: MotiTransitionProp<
    StyleValueWithReplacedTransforms<ViewStyle | TextStyle | ImageStyle>
  >
} = {
  transition: {
    type: 'timing',
    duration: 300,
    easing: Easing.bezier(0.13, 0.69, 0.5, 0.98),
  },
}
export default Box

export const fadeSlideLeftIn = () => {
  'worklet'
  const animations = {
    opacity: withDelay(300, withTiming(1, { duration: 200 })),
    transform: [{ translateX: withDelay(300, withTiming(0, { duration: 200 })) }],
  }
  const initialValues = {
    opacity: 0,
    transform: [{ translateX: 5 }],
  }
  return {
    initialValues,
    animations,
  }
}

export const fadeSlideLeftOut = () => {
  'worklet'
  const animations = {
    opacity: withTiming(0, { duration: 200 }),
    transform: [{ translateX: withTiming(-5, { duration: 200 }) }],
  }
  const initialValues = {
    opacity: 1,
    transform: [{ translateX: 0 }],
  }
  return {
    initialValues,
    animations,
  }
}

export const fadeSlideLeftAnimations = {
  entering: fadeSlideLeftIn,
  exiting: fadeSlideLeftOut,
}

export const fadeSlideUpIn = () => {
  'worklet'
  const animations = {
    opacity: withDelay(300, withTiming(1, { duration: 200 })),
    transform: [{ translateY: withDelay(300, withTiming(0, { duration: 200 })) }],
  }
  const initialValues = {
    opacity: 0,
    transform: [{ translateY: 5 }],
  }
  return {
    initialValues,
    animations,
  }
}

export const fadeSlideUpOut = () => {
  'worklet'
  const animations = {
    opacity: withTiming(0, { duration: 200 }),
    transform: [{ translateY: withTiming(-5, { duration: 200 }) }],
  }
  const initialValues = {
    opacity: 1,
    transform: [{ translateY: 0 }],
  }
  return {
    initialValues,
    animations,
  }
}

export const fadeSlideUpAnimations = {
  entering: fadeSlideUpIn,
  exiting: fadeSlideUpOut,
}

export const fadeSlideRightIn = () => {
  'worklet'
  const animations = {
    opacity: withDelay(300, withTiming(1, { duration: 200 })),
    transform: [{ translateX: withDelay(300, withTiming(0, { duration: 200 })) }],
  }
  const initialValues = {
    opacity: 0,
    transform: [{ translateX: 5 }],
  }
  return {
    initialValues,
    animations,
  }
}

export const fadeSlideRightOut = () => {
  'worklet'
  const animations = {
    opacity: withTiming(0, { duration: 200 }),
    transform: [{ translateX: withTiming(5, { duration: 200 }) }],
  }
  const initialValues = {
    opacity: 1,
    transform: [{ translateX: 0 }],
  }
  return {
    initialValues,
    animations,
  }
}

export const fadeSlideRightAnimations = {
  entering: fadeSlideRightIn,
  exiting: fadeSlideRightOut,
}

export const fadeSlideBottomIn = () => {
  'worklet'
  const animations = {
    opacity: withDelay(300, withTiming(1, { duration: 200 })),
    transform: [{ translateY: withDelay(300, withTiming(0, { duration: 200 })) }],
  }
  const initialValues = {
    opacity: 0,
    transform: [{ translateY: -5 }],
  }
  return {
    initialValues,
    animations,
  }
}

export const fadeSlideBottomOut = () => {
  'worklet'
  const animations = {
    opacity: withTiming(0, { duration: 200 }),
    transform: [{ translateY: withTiming(5, { duration: 200 }) }],
  }
  const initialValues = {
    opacity: 1,
    transform: [{ translateY: 0 }],
  }
  return {
    initialValues,
    animations,
  }
}

export const fadeSlideBottomAnimations = {
  entering: fadeSlideBottomIn,
  exiting: fadeSlideBottomOut,
}

type FadingTextProps = Omit<TextProps, 'direction'> & {
  direction?: 'left' | 'right' | 'top' | 'bottom'
  children: string
}

export const FadingText = ({ children, direction = 'left', ...props }: FadingTextProps) => {
  const animationMap = {
    left: { entering: fadeSlideLeftIn, exiting: fadeSlideLeftOut },
    right: { entering: fadeSlideRightIn, exiting: fadeSlideRightOut },
    top: { entering: fadeSlideUpIn, exiting: fadeSlideUpOut },
    bottom: { entering: fadeSlideBottomIn, exiting: fadeSlideBottomOut },
  }

  const { entering: enteringAnimation, exiting: exitingAnimation } = animationMap[direction]

  return (
    <LayoutAnimationConfig skipEntering skipExiting>
      <AnimatedText
        key={children}
        entering={enteringAnimation}
        exiting={exitingAnimation}
        {...props}
      >
        {children}
      </AnimatedText>
    </LayoutAnimationConfig>
  )
}

type FadingViewProps = Omit<BoxProps, 'direction'> & {
  keyProp: string
  animateLayout?: boolean
  direction?: 'left' | 'right' | 'top' | 'bottom'
  entering?: EntryExitAnimationFunction | ComplexAnimationBuilder
  exiting?: EntryExitAnimationFunction | ComplexAnimationBuilder
  skipEntering?: boolean
  skipExiting?: boolean
}

export const FadingBox = ({
  children,
  keyProp,
  animateLayout = true,
  direction = 'left',
  entering,
  exiting,
  skipEntering = true,
  skipExiting = true,
  ...props
}: FadingViewProps) => {
  const animationMap = {
    left: { entering: fadeSlideLeftIn, exiting: fadeSlideLeftOut },
    right: { entering: fadeSlideRightIn, exiting: fadeSlideRightOut },
    top: { entering: fadeSlideUpIn, exiting: fadeSlideUpOut },
    bottom: { entering: fadeSlideBottomIn, exiting: fadeSlideBottomOut },
  }

  const defaultAnims = animationMap[direction]
  const enteringAnimation = entering ?? defaultAnims.entering
  const exitingAnimation = exiting ?? defaultAnims.exiting

  return (
    <LayoutAnimationConfig skipEntering={skipEntering} skipExiting={skipExiting}>
      <AnimatedBox
        key={keyProp ?? children?.toString() ?? ''}
        entering={enteringAnimation}
        exiting={exitingAnimation}
        layout={animateLayout ? LinearTransition : undefined}
        {...props}
      >
        {children}
      </AnimatedBox>
    </LayoutAnimationConfig>
  )
}
