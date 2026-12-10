import { useEffect, useRef, type ReactNode } from 'react'
import { findNodeHandle, Platform, View, type StyleProp, type ViewStyle } from 'react-native'
import {
  KeyboardControllerNative,
  KeyboardEvents,
  useReanimatedKeyboardAnimation,
  useWindowDimensions,
} from 'react-native-keyboard-controller'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'

type Props = {
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

/**
 * Pads its bottom by the part of the keyboard that covers it, so that what sits at its bottom
 * (an editor's toolbar) stays on top of the keyboard, frame by frame.
 *
 * KeyboardAvoidingView's `automaticOffset` reads the view's place on screen once per layout. A
 * page pushed into a sheet is laid out before its native view exists: that reading fails, the
 * view falls back to its place in its parent, which leaves out the sheet's offset, and nothing
 * reads it again since the layout does not change. Here the place is read again each time the
 * keyboard starts to open, when the page is on screen.
 */
export default function KeyboardPaddingView({ style, children }: Props) {
  const ref = useRef<View>(null)
  const { height: keyboardHeight } = useReanimatedKeyboardAnimation()
  const { height: windowHeight } = useWindowDimensions()
  // Bottom edge of the view in the window. The padding is inside the view: it does not move it.
  const viewBottom = useSharedValue<number | null>(null)

  const measure = () => {
    if (Platform.OS === 'web') return
    const tag = findNodeHandle(ref.current)
    if (tag === null) return
    KeyboardControllerNative.viewPositionInWindow(tag)
      .then(position => viewBottom.set(position.y + position.height))
      // Not mounted yet: the next opening of the keyboard reads it.
      .catch(() => {})
  }

  useEffect(() => {
    const subscription = KeyboardEvents.addListener('keyboardWillShow', measure)
    return () => subscription.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const animatedStyle = useAnimatedStyle(() => {
    const bottom = viewBottom.get()
    if (bottom === null) return { paddingBottom: 0 }
    // The shared height is negative while the keyboard is open.
    const keyboardTop = windowHeight + keyboardHeight.get()
    return { paddingBottom: Math.max(bottom - keyboardTop, 0) }
  })

  return (
    <Animated.View ref={ref} collapsable={false} onLayout={measure} style={[style, animatedStyle]}>
      {children}
    </Animated.View>
  )
}
