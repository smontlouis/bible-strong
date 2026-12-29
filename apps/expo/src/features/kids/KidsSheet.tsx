// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useNavigation } from 'expo-router'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'
import { Gesture, GestureDetector, ScrollView } from 'react-native-gesture-handler'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'

import { trackAnalyticsEvent } from '~helpers/analytics'
import { subscribeToHardwareBackPress } from '~helpers/hardwareBackPress'
import { LANGUAGE_NAMES } from '~helpers/languageUtils'
import { useWebKeys } from '~helpers/useWebKeys'
import { useKidsLanguage } from '~state/resourcesLanguage'

import type { KidsPerson } from './kidsCatalog'
import { KIDS } from './kidsTheme'
import { RoundButton } from './KidsUi'
import LanguageSheet from './sheets/LanguageSheet'
import PeriodsSheet from './sheets/PeriodsSheet'
import PersonSheet from './sheets/PersonSheet'
import ReadingSheet from './sheets/ReadingSheet'

export type KidsSheetContent =
  | { type: 'person'; person: KidsPerson }
  | { type: 'periods'; onSelect: (index: number) => void }
  | { type: 'reading'; sensitive: boolean }
  | { type: 'language' }

type KidsSheetApi = {
  /** Whether one stands over the page. */
  covered: boolean
  open: (content: KidsSheetContent) => void
  close: () => void
}

const KidsSheetContext = createContext<KidsSheetApi>({
  covered: false,
  open: () => {},
  close: () => {},
})

export const useKidsSheet = () => use(KidsSheetContext)

/** The button of a bar that shows the language of the stories, and changes it. */
export const useLanguageButton = () => {
  const { t } = useTranslation()
  const sheet = useKidsSheet()
  const [language] = useKidsLanguage()
  return {
    icon: 'language',
    flag: language,
    label: `${t('kids.language.title')}, ${LANGUAGE_NAMES[language]}`,
    onPress: () => sheet.open({ type: 'language' }),
  } as const
}

/** How far down the sheet waits before it opens, whatever its height. */
const AWAY = 1400

/**
 * The section's own sheet, drawn above its pages: over the book it takes most of the height, and
 * holds the section's own letters and pictures.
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
          {content.type === 'person' && <PersonSheet person={content.person} wide={wide} />}
          {content.type === 'periods' && <PeriodsSheet onSelect={content.onSelect} />}
          {content.type === 'reading' && <ReadingSheet sensitive={content.sensitive} />}
          {content.type === 'language' && <LanguageSheet />}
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

export const KidsSheetProvider = ({
  children,
  onCover,
}: {
  children: ReactNode
  /** Whether a sheet stands over the pages. */
  onCover: (covered: boolean) => void
}) => {
  const [content, setContent] = useState<KidsSheetContent | null>(null)
  // How the sheet on screen closes itself, once it is laid out.
  const [bound, setBound] = useState<{ close: () => void } | null>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const covered = !!content
  useEffect(() => onCover(covered), [onCover, covered])
  // Android's back closes the sheet before the page under it, unless a page of the app stands over
  // both (« En savoir plus »).
  const section = useNavigation()
  useEffect(() => {
    if (!covered) return
    return subscribeToHardwareBackPress(() => {
      if (!section.isFocused()) return false
      bound?.close()
      return true
    })
  }, [covered, bound, section])
  useWebKeys({ Escape: () => bound?.close() }, covered && section.isFocused())
  const api: KidsSheetApi = {
    covered,
    open: next => {
      if (next.type === 'person')
        void trackAnalyticsEvent('kids_person_opened', { person: next.person.slug })
      setBound(null)
      setContent(next)
    },
    close: () => bound?.close(),
  }
  return (
    <KidsSheetContext value={api}>
      {children}
      {content && (
        <View
          className="absolute inset-0 overflow-hidden"
          onLayout={({ nativeEvent: { layout } }) =>
            setBox({ width: layout.width, height: layout.height })
          }
        >
          {box.width > 0 && (
            <SheetPanel
              key={contentKey(content)}
              content={content}
              width={box.width}
              height={box.height}
              bindClose={close => setBound({ close })}
              onClosed={() => {
                setContent(null)
                setBound(null)
              }}
            />
          )}
        </View>
      )}
    </KidsSheetContext>
  )
}

const contentKey = (content: KidsSheetContent) =>
  content.type === 'person' ? content.person.slug : content.type
