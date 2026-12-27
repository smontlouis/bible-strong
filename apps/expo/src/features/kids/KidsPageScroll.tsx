import { LinearGradient } from 'expo-linear-gradient'
import { use, type ReactNode } from 'react'
import { Pressable, View, type GestureResponderEvent, type ViewStyle } from 'react-native'
import Transition from 'react-native-screen-transitions'

import { PageToneContext } from './kidsReading'
import { usePageTop } from './usePageTop'

const FADE = 34

/**
 * The words of a page, which scroll under a picture or beside it that stays. They fade out at the
 * bottom, where more may come. At their top, a finger pulling down closes the story.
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
  const scroll = usePageTop(shown)
  return (
    <View style={{ flex: 1, backgroundColor: paper }}>
      <Transition.ScrollView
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
      </Transition.ScrollView>
      <LinearGradient
        pointerEvents="none"
        colors={[`${paper}00`, paper]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE }}
      />
    </View>
  )
}

export default KidsPageScroll
