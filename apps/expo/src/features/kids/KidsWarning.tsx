// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useTranslation } from 'react-i18next'
import { useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Transition from 'react-native-screen-transitions'

import Box from '~common/ui/Box'

import type { KidsStory } from './kidsCatalog'
import { coverPicture } from './kidsConfig'
import { PageToneContext, pictureHeight, useKidsReading } from './kidsReading'
import { PillButton, PinnedCard } from './KidsStoryEnd'
import { KIDS } from './kidsTheme'
import { BigButton, KidsPicture, KidsText, StoryChips } from './KidsUi'
import { usePageTop } from './usePageTop'

/**
 * What an adult should know before reading one of the few hard stories aloud: laid out as the
 * story is, over its picture on a phone held upright, beside it in landscape.
 */
const KidsWarning = ({
  story,
  onRead,
  onClose,
}: {
  story: KidsStory
  onRead: () => void
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const { tone } = useKidsReading()
  const { attach } = usePageTop(true)
  const beside = width > height
  const size = Math.min(width, height) > 600 ? 34 : 27
  // The size it opened at, so it does not move when this page comes.
  const picture = beside
    ? { width: width / 2, height }
    : { width, height: pictureHeight(width, height) }
  const cardTop = Math.round(Math.min(width, height * 0.5)) - 72
  return (
    <PageToneContext value={tone}>
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: tone.paper }}>
        {beside && <KidsPicture name={coverPicture(story.id)} transition={0} style={picture} />}
        <Transition.ScrollView
          ref={attach}
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: beside ? 'center' : 'flex-start',
            paddingTop: beside ? 34 : 0,
            paddingBottom: insets.bottom + 28,
          }}
        >
          {!beside && <KidsPicture name={coverPicture(story.id)} transition={0} style={picture} />}
          <Box
            className="w-full px-[22px] gap-[24px]"
            style={{ maxWidth: 560, marginTop: beside ? 0 : cardTop - picture.height }}
          >
            <PinnedCard
              icon="warning"
              label={t('kids.beforeReading')}
              color={KIDS.rust}
              size={size}
            >
              <KidsText accessibilityRole="header" face="heavy" size={size} className="text-center">
                {story.title}
              </KidsText>
              <KidsText color={KIDS.soft} className="text-center mt-[2px] mb-[12px]">
                {story.reference}
              </KidsText>
              <StoryChips story={story} />
              <Box
                className="w-full rounded-[20px] px-[16px] py-[14px] mt-[16px]"
                style={{ backgroundColor: '#fde3d3' }}
              >
                <KidsText size={19} color={KIDS.ink} className="text-center">
                  {story.warning}
                </KidsText>
              </Box>
            </PinnedCard>
            <Box className="gap-[12px] items-center">
              <BigButton label={t('kids.readStory')} onPress={onRead} className="w-full" />
              <PillButton icon="back" label={t('kids.back')} onPress={onClose} />
            </Box>
          </Box>
        </Transition.ScrollView>
      </View>
    </PageToneContext>
  )
}

export default KidsWarning
