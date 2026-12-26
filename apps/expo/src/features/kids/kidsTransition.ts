import Transition, { type ScreenStyleInterpolator } from 'react-native-screen-transitions'
import type { KidsSeries, KidsStory } from './kidsCatalog'
import { KIDS } from './kidsTheme'

/** What a page grows out of, and goes back into: a medallion or a cover carries the same name. */
export const seriesBoundary = (series: KidsSeries) => `series-${series.key}`
export const storyBoundary = (story: KidsStory) => `story-${story.id}`

const BACKDROP = KIDS.ink

const grow: ScreenStyleInterpolator = ({ active, bounds, focused, progress }) => {
  'worklet'
  const params = active.route.params as { id?: string; key?: string; from?: string } | undefined
  // `from` is the story first opened, for a reader who went on to the next ones.
  const story = params?.from ?? params?.id
  const id = params?.key ? `series-${params.key}` : story ? `story-${story}` : undefined
  if (!id) return null
  const styles = bounds(id).navigation.zoom({ backdropColor: BACKDROP, borderRadius: 40 })
  // Nothing on the page behind to grow from (a link, a story met on another page): it fades in.
  if (focused && !bounds(id).link()?.source)
    return {
      content: { style: { opacity: progress, transform: [{ scale: 0.94 + 0.06 * progress }] } },
    }
  return styles
}

/** A page that opens full screen out of the picture tapped, on iOS, Android and the web alike. */
export const growOptions = {
  screenStyleInterpolator: grow,
  transitionSpec: Transition.Specs.Zoom,
} as const
