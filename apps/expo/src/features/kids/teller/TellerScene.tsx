// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useState } from 'react'
import { View } from 'react-native'
import Animated, { cubicBezier } from 'react-native-reanimated'

import { pagePicture } from '../kidsConfig'
import type { KidsStory } from '../kidsCatalog'
import { previewOf } from '../kidsFiles'
import KidsMelt from '../KidsMelt'
import { KidsPicture } from '../KidsUi'
import { KIDS } from '../kidsTheme'
import { edgeColors } from './edgeColors'
import type { ScenePlace } from './stage'

const fill = { position: 'absolute', inset: 0 } as const
/** Of its own ground, what goes on where the picture ends: an eighth of it. */
const GROUND = 8
/** Darker towards her sentence, so that she stands on something. */
const DEEPER = ['rgba(30, 15, 5, 0)', 'rgba(30, 15, 5, 0.2)'] as const

const appears = {
  animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
  animationDuration: 500,
  animationTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
}

/**
 * A page's picture, which melts at its edge into the colours it has there. They come from its
 * small preview, a handful of colours without a shape in them, stretched as far as the page goes.
 */
const Picture = ({ name, place }: { name: string; place: ScenePlace }) => {
  const { left, width, height, melts, melt } = place
  const size = { width, height }
  const foot = melts === 'foot'
  const preview = previewOf(name)
  return (
    <>
      {foot ? (
        <View style={{ ...fill, top: height - melt, overflow: 'hidden' }}>
          <Image
            source={preview}
            contentFit="fill"
            accessible={false}
            style={{ ...fill, transformOrigin: 'bottom', transform: [{ scaleY: GROUND }] }}
          />
          <LinearGradient colors={DEEPER} locations={[0.3, 1]} style={fill} />
        </View>
      ) : (
        // Its edge from top to bottom would be stripes: two colours of it are enough.
        <LinearGradient
          colors={preview ? edgeColors(preview.thumbhash) : [KIDS.cream, KIDS.cream]}
          locations={[0.15, 0.85]}
          style={fill}
        />
      )}
      <View style={{ position: 'absolute', left, top: 0, ...size, overflow: 'hidden' }}>
        <KidsMelt
          melt={melt}
          // Only its left edge melts beside her: the other one is out of the page.
          painting={foot ? width : width + melt}
          width={width}
          height={height}
          foot={foot}
        >
          <KidsPicture name={name} style={size} />
        </KidsMelt>
      </View>
    </>
  )
}

/** The picture of the page as the place she tells the story in; the next one comes over it. */
const TellerScene = ({
  story,
  page,
  place,
}: {
  story: KidsStory
  page: number
  place: ScenePlace
}) => {
  const [seen, setSeen] = useState([page])
  if (seen.at(-1) !== page) setSeen([...seen.slice(-1), page])
  return seen.map((one, index) => (
    <Animated.View
      key={one}
      pointerEvents="none"
      style={[fill, { overflow: 'hidden' }, index > 0 && appears]}
    >
      <Picture name={pagePicture(story.id, one + 1)} place={place} />
    </Animated.View>
  ))
}

export default TellerScene
