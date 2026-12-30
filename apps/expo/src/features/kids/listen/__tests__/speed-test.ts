type Speed = typeof import('../speed')
type Listener = (state: object) => void

let mockListener: Listener
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    addEventListener: (listener: Listener) => {
      mockListener = listener
      return () => {}
    },
  },
}))

let speed: Speed
beforeEach(() => {
  jest.useFakeTimers()
  jest.resetModules()
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- a new launch for each test
  speed = require('../speed')
  speed.watchNetwork()
  mockListener({ type: 'cellular', isConnected: true, details: { cellularGeneration: '4g' } })
})
afterEach(() => {
  jest.useRealTimers()
  Reflect.deleteProperty(globalThis.navigator, 'connection')
})
const bring = (bytes: number, milliseconds: number) => {
  const ended = speed.downloading()
  jest.advanceTimersByTime(milliseconds)
  ended(bytes)
}

describe('the speed of the network', () => {
  it('is taken for good until something says otherwise', () => {
    expect(speed.isSlow()).toBe(false)
    bring(30_000, 5_000)
    expect(speed.isSlow()).toBe(false)
  })

  it('is measured on what comes, and does not swing', () => {
    bring(300_000, 3_000)
    expect(speed.isSlow()).toBe(true)
    bring(300_000, 1_200)
    expect(speed.isSlow()).toBe(true)
    bring(300_000, 800)
    expect(speed.isSlow()).toBe(false)
    bring(300_000, 1_200)
    expect(speed.isSlow()).toBe(false)
  })

  it('weighs together the downloads that share it', () => {
    const ends = Array.from({ length: 4 }, () => speed.downloading())
    jest.advanceTimersByTime(1_000)
    ends.forEach(ended => ended(140_000))
    expect(speed.isSlow()).toBe(false)
  })

  it('counts the voice that comes beside a download', () => {
    const ended = speed.downloading()
    jest.advanceTimersByTime(1_000)
    speed.alsoCame(300_000)
    ended(160_000)
    expect(speed.isSlow()).toBe(false)
  })

  it('is corrected by the small files that follow each other', () => {
    Object.assign(globalThis.navigator, { connection: { effectiveType: '3g' } })
    for (const bytes of [40_000, 60_000, 60_000]) {
      expect(speed.isSlow()).toBe(true)
      bring(bytes, 40)
      jest.advanceTimersByTime(5_000)
    }
    expect(speed.isSlow()).toBe(false)
  })

  it('learns nothing from a cache', () => {
    bring(300_000, 3_000)
    bring(800_000, 1)
    expect(speed.isSlow()).toBe(true)
  })

  it('is slow for a while after a voice made the story wait, or until the network changes', () => {
    speed.madeWait()
    expect(speed.isSlow()).toBe(true)
    jest.advanceTimersByTime(6 * 60_000)
    expect(speed.isSlow()).toBe(false)
    speed.madeWait()
    mockListener({ type: 'wifi', isConnected: true, details: {} })
    expect(speed.isSlow()).toBe(false)
  })

  it('believes what the device says before anything came', () => {
    mockListener({ type: 'cellular', isConnected: true, details: { cellularGeneration: '3g' } })
    expect(speed.isSlow()).toBe(true)
    Object.assign(globalThis.navigator, { connection: { effectiveType: '3g', downlink: 8 } })
    expect(speed.isSlow()).toBe(true)
    Object.assign(globalThis.navigator, { connection: { effectiveType: '4g', downlink: 0.7 } })
    expect(speed.isSlow()).toBe(false)
  })
})
