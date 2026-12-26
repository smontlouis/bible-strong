// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { createContext, use, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, useWindowDimensions, View } from 'react-native'
import { Gesture, GestureDetector, ScrollView } from 'react-native-gesture-handler'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'

import type { KidsPerson, KidsSeries } from './kidsCatalog'
import KidsStage from './KidsStage'
import { KIDS } from './kidsTheme'
import { RoundButton } from './KidsUi'
import PeriodsSheet from './sheets/PeriodsSheet'
import PersonSheet from './sheets/PersonSheet'
import SeriesSheet from './sheets/SeriesSheet'

export type KidsSheetContent =
  | { type: 'series'; series: KidsSeries }
  | { type: 'person'; person: KidsPerson }
  | { type: 'periods'; onSelect: (index: number) => void }

type KidsSheetApi = {
  open: (content: KidsSheetContent) => void
  close: () => void
  /** The book turns itself in a phone locked upright, and its sheets with it. */
  setTurned: (turned: boolean) => void
}

const KidsSheetContext = createContext<KidsSheetApi>({
  open: () => {},
  close: () => {},
  setTurned: () => {},
})

export const useKidsSheet = () => use(KidsSheetContext)

/** How far down the sheet waits before it opens, whatever its height. */
const AWAY = 1400

/**
 * The section's own sheet, above its pages. A native sheet cannot turn with the book, which lies
 * in landscape on a phone held upright, so this one is drawn in the page.
 */
const SheetPanel = ({
  content,
  width,
  height,
  onClosed,
  bindClose,
}: {
  content: KidsSheetContent
  width: number
  height: number
  onClosed: () => void
  bindClose: (close: () => void) => void
}) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const offset = useSharedValue(AWAY)
  const wide = width > height
  const panelWidth = Math.min(width, wide ? 640 : 560)
  const open = () => offset.set(withSpring(0, { damping: 26, stiffness: 230, mass: 0.9 }))
  const close = () =>
    offset.set(
      withTiming(AWAY, { duration: 260 }, finished => {
        if (finished) scheduleOnRN(onClosed)
      })
    )
  const drag = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate(event => {
      offset.set(Math.max(0, event.translationY))
    })
    .onEnd(event => {
      if (event.translationY > 110 || event.velocityY > 900) scheduleOnRN(close)
      else offset.set(withSpring(0, { damping: 24, stiffness: 240 }))
    })
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }))
  const veil = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, offset.get() / Math.max(1, height * 0.8)),
  }))
  return (
    <>
      <Animated.View
        style={[{ position: 'absolute', inset: 0, backgroundColor: 'rgba(29, 18, 7, 0.65)' }, veil]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('kids.close')}
          onPress={close}
          style={{ flex: 1 }}
        />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        onLayout={() => {
          bindClose(close)
          open()
        }}
        style={[
          {
            position: 'absolute',
            bottom: 0,
            left: (width - panelWidth) / 2,
            width: panelWidth,
            maxHeight: height * (wide ? 0.94 : 0.88),
            backgroundColor: KIDS.paper,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            overflow: 'hidden',
          },
          panel,
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(26, insets.bottom + 14) }}
        >
          {content.type === 'series' && <SeriesSheet series={content.series} width={panelWidth} />}
          {content.type === 'person' && <PersonSheet person={content.person} wide={wide} />}
          {content.type === 'periods' && <PeriodsSheet onSelect={content.onSelect} />}
        </ScrollView>
        <GestureDetector gesture={drag}>
          <View
            className="absolute top-0 left-0 right-[70px] h-[70px] items-center"
            style={{ paddingLeft: 70 }}
          >
            <View
              className="mt-[8px] h-[5px] w-[42px] rounded-full"
              style={{ backgroundColor: 'rgba(44, 32, 22, 0.28)' }}
            />
          </View>
        </GestureDetector>
        <RoundButton
          icon="close"
          label={t('kids.close')}
          onPress={close}
          style={{ position: 'absolute', right: 14, top: 14 }}
        />
      </Animated.View>
    </>
  )
}

export const KidsSheetProvider = ({ children }: { children: ReactNode }) => {
  const [content, setContent] = useState<KidsSheetContent | null>(null)
  const [turned, setTurned] = useState(false)
  // How the sheet on screen closes itself, once it is laid out.
  const [bound, setBound] = useState<{ close: () => void } | null>(null)
  const window = useWindowDimensions()
  const portrait = window.height >= window.width
  const api: KidsSheetApi = {
    open: next => {
      setBound(null)
      setContent(next)
    },
    close: () => bound?.close(),
    setTurned,
  }
  return (
    <KidsSheetContext value={api}>
      {children}
      {content && (
        <View className="absolute inset-0">
          <KidsStage turned={turned && portrait}>
            {({ width, height }) => (
              <SheetPanel
                key={contentKey(content)}
                content={content}
                width={width}
                height={height}
                bindClose={close => setBound({ close })}
                onClosed={() => {
                  setContent(null)
                  setBound(null)
                }}
              />
            )}
          </KidsStage>
        </View>
      )}
    </KidsSheetContext>
  )
}

const contentKey = (content: KidsSheetContent) =>
  content.type === 'series'
    ? content.series.key
    : content.type === 'person'
      ? content.person.slug
      : content.type
