import { LinearGradient } from 'expo-linear-gradient'
import { use, useEffect, useRef, type ReactNode } from 'react'
import {
  Pressable,
  ScrollView,
  View,
  type GestureResponderEvent,
  type ViewStyle,
} from 'react-native'

import { PageToneContext } from './kidsReading'

const FADE = 34

/**
 * The words of a page, which scroll under a picture or beside it that stays. They fade out at the
 * bottom, where more may come.
 */
const KidsPageScroll = ({
  shown,
  label,
  onPress,
  style,
  children,
}: {
  /** Whether the page is the one read: left half read, it opens on its first words the next time. */
  shown: boolean
  label?: string
  onPress: (event: GestureResponderEvent) => void
  style: ViewStyle
  children: ReactNode
}) => {
  const { paper } = use(PageToneContext)
  const scroll = useRef<ScrollView>(null)
  useEffect(() => {
    if (!shown) scroll.current?.scrollTo({ y: 0, animated: false })
  }, [shown])
  return (
    <View style={{ flex: 1, backgroundColor: paper }}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {/* No button role: a page holds buttons of its own, and one cannot hold another. */}
        <Pressable
          accessible={label ? undefined : false}
          accessibilityLabel={label}
          onPress={onPress}
          style={[{ flexGrow: 1 }, style]}
        >
          {children}
        </Pressable>
      </ScrollView>
      <LinearGradient
        pointerEvents="none"
        colors={[`${paper}00`, paper]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE }}
      />
    </View>
  )
}

export default KidsPageScroll
