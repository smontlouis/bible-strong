const PADDING = 16

/**
 * Where a story's header starts and ends in its scene. `left` and `right` are the rooms taken at
 * the page's edges (the sidebar button, the status bar's column); the empty `margin` on each side
 * of a scene centred in a wide page covers all or part of them.
 */
export const getStoryHeaderEdges = ({
  margin,
  left,
  right,
}: {
  margin: number
  left: number
  right: number
}) => ({
  left: PADDING + Math.max(0, left - margin),
  right: PADDING + Math.max(0, right - margin),
})
