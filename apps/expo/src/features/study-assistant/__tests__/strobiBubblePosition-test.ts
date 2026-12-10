import { BUBBLE_EDGE_GAP, clampBubbleOffset, isDrag, panelPlacement } from '../strobiBubblePosition'

const viewport = { width: 1280, height: 800 }
const size = 58
// Opened, the bubble grows by half: it needs 87 px plus the gap.
const room = size * 1.5 + BUBBLE_EDGE_GAP

describe('clampBubbleOffset', () => {
  it('keeps a position inside the window as it is', () => {
    expect(clampBubbleOffset({ right: 300, bottom: 200 }, viewport, size)).toEqual({
      right: 300,
      bottom: 200,
    })
  })

  it('keeps the gap to the bottom-right edges', () => {
    expect(clampBubbleOffset({ right: -40, bottom: 3 }, viewport, size)).toEqual({
      right: BUBBLE_EDGE_GAP,
      bottom: BUBBLE_EDGE_GAP,
    })
  })

  it('leaves room for the grown bubble at the top-left edges', () => {
    expect(clampBubbleOffset({ right: 5000, bottom: 5000 }, viewport, size)).toEqual({
      right: viewport.width - room,
      bottom: viewport.height - room,
    })
  })

  it('brings a dropped bubble back inside a window that shrank', () => {
    expect(
      clampBubbleOffset({ right: 1100, bottom: 700 }, { width: 900, height: 600 }, size)
    ).toEqual({ right: 900 - room, bottom: 600 - room })
  })

  it('falls back to the corner in a window too small for the bubble', () => {
    expect(clampBubbleOffset({ right: 50, bottom: 50 }, { width: 80, height: 80 }, size)).toEqual({
      right: BUBBLE_EDGE_GAP,
      bottom: BUBBLE_EDGE_GAP,
    })
  })
})

describe('isDrag', () => {
  it('treats a small slip of the hand as a click', () => {
    expect(isDrag(2, 3)).toBe(false)
  })

  it('treats a real move as a drag', () => {
    expect(isDrag(6, 0)).toBe(true)
    expect(isDrag(-4, -4)).toBe(true)
  })
})

describe('panelPlacement', () => {
  it('opens above and to the left from the bottom-right', () => {
    expect(panelPlacement({ right: 24, bottom: 24 }, viewport, size)).toEqual({
      side: 'top',
      align: 'end',
    })
  })

  it('opens below and to the right from the top-left', () => {
    expect(panelPlacement({ right: 1100, bottom: 650 }, viewport, size)).toEqual({
      side: 'bottom',
      align: 'start',
    })
  })
})
