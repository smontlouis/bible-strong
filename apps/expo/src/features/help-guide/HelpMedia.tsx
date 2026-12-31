import {
  helpImageUrl,
  helpVideoUrl,
  type HelpCard,
  type HelpLanguage,
} from '@bible-strong/help-guide'
import { Image } from 'expo-image'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Animated from 'react-native-reanimated'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { fadeIn, fadeOut } from '~common/ui/motion'
import Text from '~common/ui/Text'
import { useConnectionStatus } from '~helpers/useConnection'
import HelpFilmPlayer from './HelpFilmPlayer'
import PressableScale from './PressableScale'

const PHONE_WIDTH = 250
const PHONE_RATIO = 402 / 874
const WIDE_RATIO = 16 / 10
const FILM_WIDTH = 270
const FILM_RATIO = 9 / 16

type MediaProps = { card: HelpCard; language: HelpLanguage }

/**
 * The mark of a film: a play button on a disc that stays readable over any picture. It sits low, off
 * the title and the faces.
 */
export const PlayMark = ({ size }: { size: number }) => (
  <Box
    className="items-center justify-center rounded-full"
    style={{ width: size, height: size, backgroundColor: 'rgba(16,27,53,0.62)' }}
  >
    {/* The triangle's weight sits on its left: a nudge centres it to the eye. */}
    <Box style={{ marginLeft: size * 0.06 }}>
      <FeatherIcon name="play" size={size * 0.42} color="white" />
    </Box>
  </Box>
)

/** Why the picture or the film is missing; the steps under it still say everything. */
const MediaMissing = ({ onRetry }: { onRetry: () => void }) => {
  const { t } = useTranslation()
  const offline = useConnectionStatus() === 'offline'
  return (
    <PressableScale
      onPress={onRetry}
      accessibilityLabel={t('dailyReading.retry')}
      style={{ alignSelf: 'stretch' }}
    >
      <Box className="flex-row items-center gap-[12px] rounded-[16px] bg-surface px-[16px] py-[14px]">
        <FeatherIcon name={offline ? 'wifi-off' : 'image'} size={18} color="grey" />
        <Text className="flex-1 text-[13px] text-grey">
          {t(offline ? 'helpGuide.mediaOffline' : 'helpGuide.mediaMissing')}
        </Text>
        <FeatherIcon name="refresh-cw" size={16} color="grey" />
      </Box>
    </PressableScale>
  )
}

/** The app as a card describes it: a phone's screen, or a computer's. */
export const HelpPicture = ({ card, language }: MediaProps) => {
  const [state, setState] = useState({ failed: false, attempt: 0 })
  if (!card.image) return null
  if (state.failed) {
    return <MediaMissing onRetry={() => setState({ failed: false, attempt: state.attempt + 1 })} />
  }
  const phone = card.image === 'phone'
  return (
    <Box
      className="self-center overflow-hidden border-continuous border border-border bg-light-primary"
      style={[
        { borderRadius: phone ? 28 : 16, aspectRatio: phone ? PHONE_RATIO : WIDE_RATIO },
        phone ? { width: PHONE_WIDTH } : { width: '100%', maxWidth: 640 },
      ]}
    >
      <Image
        key={state.attempt}
        source={helpImageUrl(card, language)}
        contentFit="cover"
        transition={220}
        accessible={false}
        onError={() => setState({ ...state, failed: true })}
        style={{ width: '100%', height: '100%' }}
      />
    </Box>
  )
}

/** A card's film: its first picture until it is touched, then the film in the same place. */
export const HelpFilm = ({ card, language }: MediaProps) => {
  const { t } = useTranslation()
  const [state, setState] = useState<'poster' | 'playing' | 'failed'>('poster')
  if (state === 'failed') return <MediaMissing onRetry={() => setState('playing')} />
  const poster = helpImageUrl(card, language)
  return (
    <Box
      className="self-center overflow-hidden border-continuous border border-border rounded-[24px] bg-light-primary"
      style={{ width: FILM_WIDTH, aspectRatio: FILM_RATIO }}
    >
      {state === 'playing' ? (
        <Animated.View entering={fadeIn} style={{ flex: 1 }}>
          <HelpFilmPlayer
            url={helpVideoUrl(card, language)}
            poster={poster}
            title={card.title}
            onError={() => setState('failed')}
          />
        </Animated.View>
      ) : (
        <Animated.View exiting={fadeOut} style={{ flex: 1 }}>
          <PressableScale
            onPress={() => setState('playing')}
            accessibilityLabel={t('helpGuide.playFilm', { title: card.title })}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 48 }}
          >
            <Image
              source={poster}
              contentFit="cover"
              transition={220}
              accessible={false}
              style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            />
            <PlayMark size={64} />
          </PressableScale>
        </Animated.View>
      )}
    </Box>
  )
}
