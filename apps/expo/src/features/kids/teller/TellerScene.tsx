// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useState } from 'react'
import { Platform, View } from 'react-native'
import Animated, { cubicBezier } from 'react-native-reanimated'

import { pagePicture } from '../kidsConfig'
import type { KidsStory } from '../kidsCatalog'
import KidsMelt from '../KidsMelt'
import { KidsPicture } from '../KidsUi'

import type { ScenePlace } from './stage'

const fill = { position: 'absolute', inset: 0 } as const
/** Android counts it in the points of the picture, and blurs more for as much. */
const BLUR = Platform.OS === 'android' ? 6 : 16
/** What a browser's blur takes from around a picture. */
const MARGIN = Platform.OS === 'web' ? 3 * BLUR : 0
/** How much longer than the picture its reflection is: nobody is recognised in it. */
const STRETCH = { foot: 4, side: 1.5 }

const appears = {
  animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
  animationDuration: 500,
  animationTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
}

/** A page's picture, which goes on out of focus where it ends. */
const Picture = ({ name, place }: { name: string; place: ScenePlace }) => {
  const { left, width, height, melts, melt } = place
  const size = { width, height }
  // The blur takes from the edges of what it is given: it is given more than the page shows.
  const wide =
    melts === 'foot'
      ? { left, top: MARGIN, width: width + 2 * MARGIN, height }
      : { left: left + MARGIN, top: 0, width: width + MARGIN, height: height + 2 * MARGIN }
  const blurred = Platform.OS === 'web' ? undefined : BLUR
  const foot = melts === 'foot'
  return (
    <>
      <View
        style={{
          position: 'absolute',
          inset: -MARGIN,
          overflow: 'hidden',
          ...(MARGIN ? { filter: `blur(${BLUR}px)` } : {}),
        }}
      >
        {/* Turned over at the edge, so that the colours meet. */}
        <View
          style={{
            position: 'absolute',
            ...wide,
            transformOrigin: foot ? 'bottom' : 'left',
            transform: [foot ? { scaleY: -STRETCH.foot } : { scaleX: -STRETCH.side }],
          }}
        >
          <KidsPicture name={name} blurRadius={blurred} style={fill} />
        </View>
        <View style={{ position: 'absolute', ...wide }}>
          <KidsPicture name={name} blurRadius={blurred} style={fill} />
        </View>
      </View>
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
