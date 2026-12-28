import { layoutBubble, NECK_REACH, NECK_WIDTH } from '../bubbleLayout'

const page = { width: 390, height: 844 }
const insets = { top: 50, bottom: 34 }
const at = (x: number, y: number, contentHeight = 200) =>
  layoutBubble({ center: { x, y }, page, insets, contentHeight })

describe('layoutBubble', () => {
  it('stands above its day when there is room, and hangs below otherwise', () => {
    expect(at(195, 480)).toMatchObject({ above: true, top: 480 - NECK_REACH - 200, height: 200 })
    expect(at(195, 200)).toMatchObject({ above: false, top: 200 + NECK_REACH, height: 200 })
  })

  it('keeps to the room left when the day holds a lot', () => {
    const layout = at(195, 480, 2000)

    expect(layout.above).toBe(true)
    expect(layout.top).toBeGreaterThanOrEqual(insets.top)
    expect(layout.top + layout.height).toBe(480 - NECK_REACH)
  })

  it('runs its neck along its side for the first and last columns', () => {
    const first = at(57, 480)
    const last = at(333, 480)

    expect(first).toMatchObject({ flushLeft: true, flushRight: false, neckLeft: 0 })
    expect(first.left).toBe(57 - NECK_WIDTH / 2)
    expect(last).toMatchObject({ flushLeft: false, flushRight: true })
    expect(last.left + last.width).toBe(333 + NECK_WIDTH / 2)
  })

  it('keeps the day in the middle of its neck everywhere', () => {
    ;[57, 103, 149, 195, 241, 287, 333].forEach(x => {
      const { left, neckLeft } = at(x, 480)
      expect(left + neckLeft + NECK_WIDTH / 2).toBe(x)
    })
  })
})
