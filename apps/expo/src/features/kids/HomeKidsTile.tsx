// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useQueryClient } from '@tanstack/react-query'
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
import { BANNER, DOVE, DOVE_ATLAS } from './kidsBundled'
import { KIDS_PATH } from './kidsConfig'
import { KIDS, KIDS_FONT_FILES } from './kidsTheme'
import { KIDS_BOUNDARY } from './kidsTransition'
import KidsLogo from './KidsLogo'
import { KidsIcon, KidsText } from './KidsUi'
import { warmKids } from './useKidsCatalog'
import { useKidsClock } from './useKidsClock'

/** Width for height: of the tile, whatever the screen, and of the painted scene in it. */
const TILE_RATIO = 2.25
const SCENE_RATIO = 1.5
/** The width the tile is drawn for: its title, its buttons and the dove scale from it. */
const TILE_UNIT = 330
const FRAME = 4
/** Said without reading the catalogue: the tile is whole before it, and without a network. */
const STORY_COUNT = 386

/** On a phone the section grows out of the tile. The root stack of the web has no such opening. */
const Frame = Platform.OS === 'web' ? View : Transition.Boundary

/** Noah's dove, back towards the ark's far shore with its olive branch, over and over. */
const Dove = ({
  size,
  width,
  clock,
}: {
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
      <AtlasLoop
        name="colombe"
        source={DOVE}
        atlas={DOVE_ATLAS}
        width={size}
        height={size}
        clock={clock}
      />
    </Animated.View>
  )
}

/** The way into the children's stories, on the home page. */
const HomeKidsTile = () => {
  const { t } = useTranslation()
  const { content } = useHomeLayout()
  const push = usePushRouteOnce()
  const client = useQueryClient()
  // On a phone the home is a drawer of the tabs' own page, still mounted once it is closed.
  const drawer = useAtomValue(compactWorkspaceDrawerAtom)
  const drawerClosed = usePathname() === '/' && drawer !== 'home'
  const clock = useKidsClock(!drawerClosed)
  // Never measured in other letters: iOS keeps the first width, and cuts what comes after.
  const [loaded, failed] = useFonts(KIDS_FONT_FILES)
  const lettered = loaded || !!failed
  // Once the home is drawn, what the path needs to be painted as soon as it opens.
  useEffect(() => {
    const timer = setTimeout(() => void warmKids(client), 1500)
    return () => clearTimeout(timer)
  }, [client])
  const width = content - 2 * FRAME
  const height = content / TILE_RATIO - 2 * FRAME
  const z = content / TILE_UNIT
  // On a wide tile the sticker would reach the cards above.
  const tag = Math.min(z, 1.25)
  const sceneHeight = width / SCENE_RATIO
  const count = STORY_COUNT
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Bible Strong Kids, ${t('news.new')}, ${t('kids.tileSubtitle', { count })}`}
      onPress={() => push({ pathname: KIDS_PATH })}
      style={({ pressed }) => ({
        marginHorizontal: HOME_GUTTER,
        marginTop: 18,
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
          <Image
            source={BANNER}
            contentFit="cover"
            contentPosition="top"
            accessible={false}
            style={{
              position: 'absolute',
              left: 0,
              // The scene stands whole on a phone; a wide tile leaves out some sky and some ground.
              top: Math.min(0, (height - sceneHeight) * 0.4),
              width,
              height: Math.max(height, sceneHeight),
            }}
          />
          <Dove size={46 * z} width={width} clock={clock} />
          <View className="items-center" style={{ paddingTop: 7 * z }}>
            {lettered && <KidsLogo size={23 * z} />}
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
      {/* A sticker across the edge, clear of the name; it stays on the home when the page opens. */}
      {lettered && (
        <View
          className="absolute rounded-full"
          style={{
            top: -10 * tag,
            right: 6 * tag,
            backgroundColor: KIDS.orange,
            borderWidth: 2,
            borderColor: KIDS.paper,
            paddingHorizontal: 9 * tag,
            paddingVertical: 2 * tag,
            transform: [{ rotate: '4deg' }],
          }}
        >
          <KidsText face="bold" size={12 * tag} line={1.3} color={KIDS.white}>
            {t('news.new')}
          </KidsText>
        </View>
      )}
    </Pressable>
  )
}

export default HomeKidsTile
