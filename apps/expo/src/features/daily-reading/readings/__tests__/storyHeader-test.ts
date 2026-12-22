import { getStoryHeaderEdges } from '../storyHeader'

it('keeps the header clear of both corners of an iPhone Duo open in landscape, sidebar docked', () => {
  // A 669 pt scene in the 690 pt left by the sidebar: its margins do not cover the status bar's
  // 84 pt column nor the sidebar button.
  expect(getStoryHeaderEdges({ margin: 10.5, left: 52, right: 84 })).toEqual({
    left: 57.5,
    right: 89.5,
  })
})

it('runs to the edges of the scene when its margins cover the corners', () => {
  expect(getStoryHeaderEdges({ margin: 141, left: 52, right: 84 })).toEqual({ left: 16, right: 16 })
  expect(getStoryHeaderEdges({ margin: Infinity, left: 52, right: 0 })).toEqual({
    left: 16,
    right: 16,
  })
})

it('leaves the corners their room when the scene fills the page', () => {
  expect(getStoryHeaderEdges({ margin: 0, left: 52, right: 0 })).toEqual({ left: 68, right: 16 })
})
