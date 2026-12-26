// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { Image } from 'expo-image'
import { usePathname } from 'expo-router'
import { useAtomValue } from 'jotai/react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, Pressable, View } from 'react-native'
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import Transition from 'react-native-screen-transitions'
import { useFonts } from 'expo-font'

import { radii } from '~common/ui/surfaces'
import { compactWorkspaceDrawerAtom } from '~features/app-switcher/workspaceViewTracking'
import { HOME_GUTTER, useHomeLayout } from '~features/home/homeLayout'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'

import AtlasLoop from './AtlasLoop'
import type { Atlas } from './kidsCatalog'
import { SLICE_COUNT } from './kidsPath'
import { isKidsEnabled, KIDS_PATH, kidsMedia, slicePicture } from './kidsConfig'
import { KIDS, KIDS_FONT_FILES } from './kidsTheme'
import { KIDS_BOUNDARY } from './kidsTransition'
import { KidsIcon, KidsPicture, KidsText } from './KidsUi'
import { useKidsCatalog } from './useKidsCatalog'
import { useKidsClock } from './useKidsClock'

const fonts = Object.fromEntries(
  Object.entries(KIDS_FONT_FILES).map(([name, file]) => [name, { uri: kidsMedia(file) }])
)

/** The four letters that dance after the name of the app, each with its colour, tilt and lift. */
const KIDS_LETTERS = [
  { letter: 'K', color: KIDS.orange, tilt: '-7deg', lift: 0 },
  { letter: 'i', color: KIDS.blue, tilt: '4deg', lift: -3 },
  { letter: 'd', color: '#5a7f22', tilt: '-4deg', lift: 1 },
  { letter: 's', color: '#7d4a86', tilt: '8deg', lift: -2 },
]
/** Width for height: of the tile, whatever the screen, and of the painted scene in it. */
const TILE_RATIO = 1.9
const SCENE_RATIO = 1.5
/** The width the tile is drawn for: its title, its buttons and the dove scale from it. */
const TILE_UNIT = 330
const FRAME = 4
/** The banner's own preview: the tile shows before the file that holds the others. */
const BANNER_PREVIEW = 'qSkOFYJVh3d/iHeaeIiZhg1X6JCk'

/** On a phone the section grows out of the tile. The root stack of the web has no such opening. */
const Frame = Platform.OS === 'web' ? View : Transition.Boundary

const Logo = ({ size }: { size: number }) => (
  <View className="flex-row items-center">
    <KidsText face="heavy" size={size} style={{ marginRight: size * 0.34 }}>
      Bible Strong
    </KidsText>
    {KIDS_LETTERS.map(({ letter, color, tilt, lift }) => (
      <KidsText
        key={letter}
        face="heavy"
        size={size * 1.45}
        color={color}
        style={{ transform: [{ translateY: lift }, { rotate: tilt }] }}
      >
        {letter}
      </KidsText>
    ))}
  </View>
)

/** Noah's dove, back towards the ark's far shore with its olive branch, over and over. */
const Dove = ({
  atlas,
  size,
  width,
  clock,
}: {
  atlas: Atlas
  size: number
  width: number
  clock: SharedValue<number>
}) => {
  const style = useAnimatedStyle(() => {
    // It starts in the middle of the sky, so the tile shows it at once.
    const t = ((clock.get() + 8) % 18) / 18
    return {
      transform: [
        { translateX: -size + (width + 2 * size) * t },
        { translateY: size * (0.35 - 0.7 * t) + Math.sin(clock.get() * 1.3) * 4 },
      ],
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: 0, top: width * 0.17 }, style]}
    >
      <AtlasLoop name="colombe" atlas={atlas} width={size} height={size} clock={clock} />
    </Animated.View>
  )
}

const Tile = () => {
  const { t } = useTranslation()
  const { content } = useHomeLayout()
  const push = usePushRouteOnce()
  const { data: catalog } = useKidsCatalog()
  // On a phone the home is a drawer of the tabs' own page, still mounted once it is closed.
  const drawer = useAtomValue(compactWorkspaceDrawerAtom)
  const drawerClosed = usePathname() === '/' && drawer !== 'home'
  const clock = useKidsClock(!drawerClosed)
  // Never measured in other letters: iOS keeps the first width, and cuts what comes after.
  const [loaded, failed] = useFonts(fonts)
  const lettered = loaded || !!failed
  // The small version of the path, 160 kB in all, so it is painted as soon as it opens.
  useEffect(() => {
    void Image.prefetch(
      Array.from({ length: SLICE_COUNT }, (_, index) => slicePicture(index, true)),
      'disk'
    )
  }, [])
  const width = content - 2 * FRAME
  const height = content / TILE_RATIO - 2 * FRAME
  const z = content / TILE_UNIT
  const sceneHeight = width / SCENE_RATIO
  const count = catalog?.stories.length ?? 386
  const dove = catalog?.raw.atlas.colombe
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Bible Strong Kids, ${t('kids.tileSubtitle', { count })}`}
      onPress={() => push({ pathname: KIDS_PATH })}
      style={({ pressed }) => ({
        marginHorizontal: HOME_GUTTER,
        marginTop: 26,
        borderRadius: radii.sheet,
        borderCurve: 'continuous',
        boxShadow: '0px 3px 10px rgba(58, 35, 11, 0.16)',
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <Frame
        id={KIDS_BOUNDARY}
        style={{
          padding: FRAME,
          borderRadius: radii.sheet,
          borderCurve: 'continuous',
          backgroundColor: KIDS.paper,
        }}
      >
        <View
          style={{
            height,
            borderRadius: radii.sheet - FRAME,
            borderCurve: 'continuous',
            overflow: 'hidden',
            backgroundColor: '#fee2b9',
          }}
        >
          <KidsPicture
            uri={kidsMedia('d/banniere.jpg')}
            placeholder={{ thumbhash: BANNER_PREVIEW }}
            style={{
              position: 'absolute',
              left: 0,
              // The scene stands whole on a phone; a wide tile leaves out some sky and some ground.
              top: Math.min(0, (height - sceneHeight) * 0.4),
              width,
              height: Math.max(height, sceneHeight),
              backgroundColor: 'transparent',
            }}
          />
          {dove && <Dove atlas={dove} size={46 * z} width={width} clock={clock} />}
          <View className="items-center" style={{ paddingTop: 7 * z }}>
            {lettered && <Logo size={23 * z} />}
          </View>
          <View
            className="absolute flex-row items-center justify-between"
            style={{ left: 10 * z, right: 10 * z, bottom: 10 * z }}
          >
            <View
              className="rounded-full"
              style={{
                backgroundColor: KIDS.paper,
                paddingHorizontal: 13 * z,
                paddingVertical: 6 * z,
                opacity: lettered ? 1 : 0,
              }}
            >
              {lettered && (
                <KidsText face="bold" size={14 * z} line={1.3}>
                  {t('kids.stories', { count })}
                </KidsText>
              )}
            </View>
            <View
              className="items-center justify-center rounded-full"
              style={{
                width: 38 * z,
                height: 38 * z,
                backgroundColor: KIDS.orange,
                boxShadow: `inset 0px -3px 0px ${KIDS.rust}`,
              }}
            >
              <KidsIcon name="next" size={21 * z} color={KIDS.white} />
            </View>
          </View>
        </View>
      </Frame>
    </Pressable>
  )
}

/** The way into the children's stories, on the home page. */
const HomeKidsTile = () => (isKidsEnabled ? <Tile /> : null)

export default HomeKidsTile
