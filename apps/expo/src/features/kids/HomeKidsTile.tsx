// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'
import { useFonts } from 'expo-font'

import Box from '~common/ui/Box'
import { HOME_GUTTER, useHomeLayout } from '~features/home/homeLayout'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'

import { isKidsEnabled, KIDS_PATH, kidsMedia } from './kidsConfig'
import { KIDS, KIDS_FONT_FILES } from './kidsTheme'
import { KidsPicture, KidsText } from './KidsUi'
import { useKidsCatalog } from './useKidsCatalog'

const fonts = Object.fromEntries(
  Object.entries(KIDS_FONT_FILES).map(([name, file]) => [name, { uri: kidsMedia(file) }])
)

const Tile = () => {
  const { t } = useTranslation()
  const { content, wide } = useHomeLayout()
  const push = usePushRouteOnce()
  const { data: catalog } = useKidsCatalog()
  useFonts(fonts)
  const height = wide ? 300 : content * 0.92
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => push({ pathname: KIDS_PATH })}
      style={({ pressed }) => ({
        marginHorizontal: HOME_GUTTER,
        marginTop: 26,
        height,
        borderRadius: 28,
        overflow: 'hidden',
        backgroundColor: '#fee2b9',
        transform: [{ scale: pressed ? 0.985 : 1 }],
      })}
    >
      <KidsPicture
        uri={kidsMedia('d/banniere.jpg')}
        contentPosition={{ left: '36%', bottom: 0 }}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: '84%',
          backgroundColor: 'transparent',
        }}
      />
      <Box className="px-[22px] pt-[20px]">
        <KidsText accessibilityRole="header" face="heavy" size={35}>
          Bible Strong Kids
        </KidsText>
        <KidsText line={1.35}>
          {t('kids.tileSubtitle', { count: catalog?.stories.length ?? 386 })}
        </KidsText>
      </Box>
      <View
        className="absolute right-[16px] bottom-[16px] rounded-[24px] px-[20px] py-[12px]"
        style={{ backgroundColor: KIDS.orange }}
      >
        <KidsText face="title" size={17} color={KIDS.white}>
          {t('kids.enter')}
        </KidsText>
      </View>
    </Pressable>
  )
}

/** The way into the children's stories, on the home page. */
const HomeKidsTile = () => (isKidsEnabled ? <Tile /> : null)

export default HomeKidsTile
