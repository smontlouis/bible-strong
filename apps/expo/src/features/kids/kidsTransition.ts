import type { ScreenStyleInterpolator } from 'react-native-screen-transitions'
import { growFrom, growSpec } from '~navigation/growTransition'
import type { KidsSeries, KidsStory } from './kidsCatalog'
import { KIDS } from './kidsTheme'

/** What a page grows out of, and goes back into: a medallion or a cover carries the same name. */
export const seriesBoundary = (series: KidsSeries) => `series-${series.key}`
export const storyBoundary = (story: KidsStory) => `story-${story.id}`

const BACKDROP = KIDS.ink

const grow: ScreenStyleInterpolator = props => {
  'worklet'
  const params = props.active.route.params as
    | { id?: string; key?: string; from?: string }
    | undefined
  // `from` is the story first opened, for a reader who went on to the next ones.
  const story = params?.from ?? params?.id
  const id = params?.key ? `series-${params.key}` : story ? `story-${story}` : undefined
  return id ? growFrom(props, id, BACKDROP) : null
}

export const growOptions = { screenStyleInterpolator: grow, transitionSpec: growSpec } as const
