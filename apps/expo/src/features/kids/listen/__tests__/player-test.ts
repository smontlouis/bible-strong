import { createListening, type ListeningStatus, type SoundPlayer } from '../player'
import { perform, type Voice } from '../score'

const voice: Voice = {
  file: ['v', 1],
  seconds: 20,
  marks: { bang: 5 },
  pages: [
    [0, 9],
    [10, 20],
  ],
}
const sounds = { bang: { file: ['b', 1] as [string, number], seconds: 2, db: -12 } }
const performance = perform(
  {
    lead: 1,
    tail: 1,
    music: [],
    places: [],
    noises: [{ sound: 'bang', at: 'bang', wait: 2 }],
  },
  voice,
  sounds
)

/** A player of 20 seconds that follows the clock of the test. */
const fakeSound = (uri: string, log: string[]) => {
  let from = 0
  let since: number | undefined
  const seconds = () => Math.min(20, from + (since === undefined ? 0 : (Date.now() - since) / 1000))
  const state = { cut: false, isReady: true }
  const player = {
    ready: () => state.isReady,
    play: (at = seconds()) => {
      from = at
      since = Date.now()
      log.push(`${uri} play ${at.toFixed(1)}`)
    },
    stop: () => {
      if (since !== undefined) log.push(`${uri} stop ${seconds().toFixed(1)}`)
      from = seconds()
      since = undefined
    },
    setVolume: () => {},
    seconds,
    interrupted: () => state.cut,
    close: () => log.push(`${uri} close`),
  } satisfies SoundPlayer
  return { state, player }
}

const setup = () => {
  const log: string[] = []
  const statuses: ListeningStatus[] = []
  const pages: number[] = []
  const fakes: Record<string, ReturnType<typeof fakeSound>> = {}
  const listening = createListening({
    performance,
    soundUri: sound => sound,
    open: uri => (fakes[uri] = fakeSound(uri, log)).player,
    openVoice: () => (fakes.voice = fakeSound('voice', log)).player,
    onStatus: status => statuses.push(status),
    onPage: page => pages.push(page),
  })
  return { listening, log, statuses, pages, fakes }
}
const wait = (seconds: number) => jest.advanceTimersByTime(seconds * 1000)

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

describe('listening to a story', () => {
  it('stops the voice for a noise, turns the page and ends', () => {
    const { listening, log, statuses, pages } = setup()
    listening.play()
    wait(5.9)
    expect(log).toEqual(['voice play 0.0'])
    wait(1.5)
    expect(log).toEqual(['voice play 0.0', 'voice stop 5.0', 'bang play 0.0'])
    wait(4)
    expect(log.at(-2)).toMatch(/^voice play 5\.\d/)
    wait(3)
    expect(pages).toEqual([1])
    wait(12)
    expect(pages).toEqual([1, 2])
    expect(statuses).toEqual(['loading', 'playing', 'ended'])
  })

  it('says where the voice is as it goes', () => {
    const told: { page: number; second: number }[] = []
    const listening = createListening({
      performance,
      soundUri: sound => sound,
      open: uri => fakeSound(uri, []).player,
      openVoice: () => fakeSound('voice', []).player,
      onStatus: () => {},
      onPage: () => {},
      onTold: ({ page, second }) => told.push({ page, second }),
    })
    listening.play()
    expect(told[0]).toEqual({ page: 0, second: -1 })
    wait(4)
    expect(told.at(-1)!.second).toBeCloseTo(3, 0)
    listening.pause()
    const { length } = told
    wait(2)
    expect(told).toHaveLength(length)
    listening.goToPage(1)
    expect(told.at(-1)!.page).toBe(1)
    listening.close()
  })

  it('goes on from the page the reader turned to', () => {
    const { listening, log, statuses } = setup()
    listening.play()
    wait(3)
    listening.goToPage(1)
    wait(1)
    expect(log.at(-1)).toMatch(/^voice play 9\.[45]/)
    expect(statuses.at(-1)).toBe('playing')
    expect(listening.page()).toBe(1)
  })

  it('goes back to the sentence, then to the one before, and on to the next page', () => {
    const { listening, log, pages } = setup()
    const second = listening.placeOf(3)!
    const places = [{ page: 0, progress: 0 }, second, { page: 1, progress: 0 }]
    listening.play()
    wait(6)
    listening.skip(-1, places)
    wait(0.1)
    expect(log.at(-1)).toMatch(/^voice play 3\.0/)
    listening.skip(-1, places)
    wait(1.2)
    expect(log.at(-1)).toMatch(/^voice play 0\.0/)
    listening.skip(1, places)
    listening.skip(1, places)
    expect(listening.page()).toBe(1)
    expect(pages).toEqual([1])
    expect(listening.skip(1, places)).toBe(false)
  })

  it('goes on after a pause from where it stopped, in the middle of a noise too', () => {
    const { listening, log } = setup()
    listening.play()
    wait(7)
    listening.pause()
    wait(30)
    listening.play()
    wait(0.2)
    expect(log.at(-1)).toMatch(/^bang play [01]\.\d/)
  })

  it('pauses when something else takes the sound', () => {
    const { listening, statuses, fakes } = setup()
    listening.play()
    wait(3)
    fakes.voice.state.cut = true
    wait(0.1)
    expect(statuses.at(-1)).toBe('paused')
  })

  it('says so when the voice does not come', () => {
    const { listening, statuses, fakes } = setup()
    listening.play()
    fakes.voice.state.isReady = false
    listening.pause()
    listening.play()
    wait(21)
    expect(statuses.at(-1)).toBe('failed')
    listening.play()
    wait(1)
    expect(statuses.at(-1)).toBe('playing')
  })

  it('leaves the network to the voice until it can speak', () => {
    const opened: string[] = []
    const open = (uri: string) => {
      opened.push(uri)
      return fakeSound(uri, []).player
    }
    const voiceSound = fakeSound('voice', [])
    voiceSound.state.isReady = false
    const listening = createListening({
      performance,
      soundUri: sound => sound,
      open,
      openVoice: () => voiceSound.player,
      onStatus: () => {},
      onPage: () => {},
    })
    listening.play()
    wait(3)
    expect(opened).toEqual([])
    voiceSound.state.isReady = true
    wait(0.1)
    expect(opened).toEqual(['bang'])
    listening.close()
  })
})
