// surface-allow: the corners of a page while it grows, not of a surface
import Transition, { type ScreenInterpolationProps } from 'react-native-screen-transitions'

/**
 * A page that opens full screen out of the picture tapped and goes back into it, the same on iOS,
 * Android and the web. The picture is a `Transition.Boundary` whose `id` the page finds again.
 */
export const growFrom = (
  { bounds, focused, progress }: ScreenInterpolationProps,
  id: string,
  backdropColor: string
) => {
  'worklet'
  const source = bounds(id)
  // The page behind keeps its size: a page closed while it opens would leave it shrunk.
  const styles = source.navigation.zoom({ backdropColor, borderRadius: 40, backgroundScale: 1 })
  // Nothing on the page behind to grow from (a link, another way in): it fades in.
  if (focused && !source.link()?.source)
    return {
      content: { style: { opacity: progress, transform: [{ scale: 0.94 + 0.06 * progress }] } },
    }
  return styles
}

export const growSpec = Transition.Specs.Zoom
