import { CurlBook, RESIST_CEILING, resist, type CurlBookScene } from '../curlBook'

// The mesh stands for its inputs: what the page was drawn at.
jest.mock('../vendor/geometry/mesh', () => ({
  buildCurlMesh: (params: { time: number; angle: number; radius: number }) => ({ ...params }),
}))

type Capture = { id: string }
type Drawn = { pages: (string | null)[]; time: number; angle: number; radius: number }

const setup = (spread = true) => {
  let answer: (outcome: 'turned' | 'refused') => void = () => {}
  const scenes: (CurlBookScene<Capture> | null)[] = []
  const unlocked = jest.fn()
  const host = {
    capture: async () => ({ id: 'from' }),
    captureTurned: async () => ({ id: 'to' }),
    turnReader: jest.fn(
      () =>
        new Promise<'turned' | 'refused'>(resolve => {
          answer = resolve
        })
    ),
    release: () => {},
    paper: () => [1, 1, 1, 1] as [number, number, number, number],
    draw: (scene: CurlBookScene<Capture> | null) => scenes.push(scene),
    unlocked,
  }
  const book = new CurlBook<Capture>(host)
  book.setLayout(800, 600, 1, spread)
  const last = (): Drawn | null => {
    const scene = scenes[scenes.length - 1]
    if (!scene) return null
    let drawn: Drawn | null = null
    scene.layers((mesh, layer) => {
      const m = mesh as unknown as { time: number; angle: number; radius: number }
      drawn ??= { pages: [], time: m.time, angle: m.angle, radius: m.radius }
      drawn.pages.push(layer.page.capture?.id ?? null)
    })
    return drawn
  }
  return { book, host, scenes, last, unlocked, answer: (o: 'turned' | 'refused') => answer(o) }
}

const settle = async (ms = 32) => {
  await jest.advanceTimersByTimeAsync(ms)
}

beforeEach(() => {
  jest.useFakeTimers({ now: 0 })
  // Frames every 16 ms of the fake clock.
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) =>
    setTimeout(() => callback(performance.now()), 16) as unknown as number
  globalThis.cancelAnimationFrame = (id?: number | null) => clearTimeout(id ?? undefined)
})
afterEach(() => {
  jest.useRealTimers()
})

describe('resist', () => {
  it('follows at first, then ever less, never past its ceiling', () => {
    expect(resist(0, 800)).toBe(0)
    expect(resist(-20, 800)).toBe(0)
    expect(resist(4, 800)).toBeCloseTo(2.2, 1)
    expect(resist(400, 800)).toBeLessThan(RESIST_CEILING * 800)
    expect(resist(4000, 800)).toBeLessThan(RESIST_CEILING * 800)
    expect(resist(4000, 800)).toBeGreaterThan(resist(400, 800))
  })
})

describe('CurlBook, the page not there yet', () => {
  it('lifts over paper under the finger, held back', async () => {
    const { book, last } = setup()
    book.dragStart([760, 300], [750, 300], 0)
    await settle()
    book.dragMove([300, 300])
    await settle()
    const drawn = last()
    expect(drawn).not.toBeNull()
    expect(drawn!.pages).toEqual(['from', null])
    expect(drawn!.time).toBeGreaterThan(0)
    expect(drawn!.time).toBeLessThan(0.5)
  })

  it('lifts the left-hand page going back on a spread', async () => {
    const { book, last } = setup()
    book.dragStart([40, 300], [50, 300], 0)
    await settle()
    book.dragMove([500, 300])
    await settle()
    const drawn = last()
    expect(drawn).not.toBeNull()
    expect(drawn!.pages).toContain(null)
  })

  it('stays flat going back on a single page, where a blank sheet would come down', async () => {
    const { book, last } = setup(false)
    book.dragStart([40, 300], [50, 300], 0)
    await settle()
    book.dragMove([500, 300])
    await settle()
    expect(last()).toBeNull()
  })

  it('goes on from where it was held once the page comes, and gives way with a tap', async () => {
    const { book, last, answer, unlocked } = setup()
    book.dragStart([760, 300], [750, 300], 0)
    await settle()
    book.dragMove([400, 300])
    await settle(300)
    const held = last()!
    answer('turned')
    await settle(16)
    const after = last()!
    expect(after.pages).toEqual(['from', 'to'])
    expect(after.time).toBeGreaterThanOrEqual(held.time - 0.001)
    expect(after.time).toBeLessThan(held.time + 0.1)
    expect(unlocked).toHaveBeenCalledTimes(1)
  })

  it('let go to turn, stays where it was held, then turns on once the page comes', async () => {
    const { book, host, scenes, last, answer } = setup()
    book.dragStart([760, 300], [750, 300], 0)
    await settle()
    book.dragMove([500, 300])
    await settle()
    const held = last()!.time
    expect(held).toBeGreaterThan(0.01)
    book.dragEnd([500, 300], 0)
    await settle(400)
    // Never back towards flat before it turns.
    expect(last()!.time).toBeCloseTo(held, 3)
    answer('turned')
    await settle(48)
    expect(last()!.time).toBeGreaterThanOrEqual(held - 0.001)
    await settle(600)
    // Turned all the way, then the reader shows again; never turned back.
    expect(scenes[scenes.length - 1]).toBeNull()
    expect(host.turnReader).toHaveBeenCalledTimes(1)
  })

  it('let go to turn, keeps the slant of the finger until it lands', async () => {
    const { book, last, answer } = setup()
    book.dragStart([760, 560], [750, 560], 0)
    await settle()
    // Up and left
    book.dragMove([500, 200])
    await settle()
    const held = last()!
    book.dragEnd([500, 200], 0)
    answer('turned')
    await settle(48)
    const turning = last()!
    // Still slanted as the finger left it, partway through the turn
    expect(turning.time).toBeGreaterThan(held.time)
    expect(Math.abs(turning.angle - Math.PI)).toBeGreaterThan(Math.abs(held.angle - Math.PI) * 0.8)
  })

  it('a finger barely moved and let go turns nothing', async () => {
    const { book, host, answer } = setup()
    book.dragStart([760, 300], [750, 300], 0)
    await settle()
    book.dragMove([745, 300])
    book.dragEnd([745, 300], 0)
    await settle(300)
    answer('turned')
    await settle(600)
    // The reader turned under the picture is turned back.
    expect(host.turnReader).toHaveBeenCalledTimes(2)
  })

  it('springs back when there is nowhere to turn to', async () => {
    const { book, last, answer } = setup()
    book.dragStart([760, 300], [750, 300], 0)
    await settle()
    book.dragMove([400, 300])
    await settle()
    expect(last()!.time).toBeGreaterThan(0.01)
    answer('refused')
    await settle(100)
    const halfway = last()
    await settle(400)
    expect(halfway === null || halfway.time > 0).toBe(true)
  })
})
