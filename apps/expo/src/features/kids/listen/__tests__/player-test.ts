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
  let stuckAt = 0
  const seconds = () => {
    if (state.isStuck && since !== undefined) since = Date.now() - (stuckAt - from) * 1000
    else stuckAt = Math.min(20, from + (since === undefined ? 0 : (Date.now() - since) / 1000))
    return stuckAt
  }
  const state = { cut: false, isReady: true, isLost: false, isStuck: false }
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
    failed: () => state.isLost,
    close: () => log.push(`${uri} close`),
  } satisfies SoundPlayer
  return { state, player }
}

const setup = () => {
  const log: string[] = []
  const statuses: ListeningStatus[] = []
  const pages: number[] = []
  const calls: string[] = []
  const reasons: unknown[] = []
  const fakes: Record<string, ReturnType<typeof fakeSound>> = {}
  const call = (name: string, again: boolean) => {
    calls.push(again ? `${name} again` : name)
    return (fakes[name] = fakeSound(name, log)).player
  }
  const listening = createListening({
    performance,
    open: call,
    openVoice: again => call('voice', again),
    onFail: reason => reasons.push(reason),
    onStatus: status => statuses.push(status),
    onPage: page => pages.push(page),
  })
  return { listening, log, statuses, pages, fakes, calls, reasons }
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

  it('opens a lost voice again where it was, and gives up when it is lost there once more', () => {
    const { listening, log, statuses, fakes, calls } = setup()
    listening.play()
    wait(4)
    fakes.voice.state.isLost = true
    wait(0.3)
    expect(calls).toEqual(['voice', 'bang', 'voice again'])
    expect(log.at(-1)).toMatch(/^voice play 3\.0/)
    expect(statuses.at(-1)).toBe('playing')
    fakes.voice.state.isLost = true
    wait(0.1)
    expect(statuses.at(-1)).toBe('failed')
    expect(calls).toHaveLength(3)
    listening.play()
    wait(1)
    expect(statuses.at(-1)).toBe('playing')
    listening.close()
  })

  it('says at once that a voice is not there', () => {
    const lost = () => {
      const { state, player } = fakeSound('voice', [])
      Object.assign(state, { isReady: false, isLost: true })
      return player
    }
    const statuses: ListeningStatus[] = []
    createListening({
      performance,
      open: uri => fakeSound(uri, []).player,
      openVoice: lost,
      onStatus: status => statuses.push(status),
      onPage: () => {},
    }).play()
    wait(0.2)
    expect(statuses).toEqual(['loading', 'failed'])
  })

  it('waits for a voice cut in its middle, and goes on where it was', () => {
    const { listening, statuses, fakes } = setup()
    listening.play()
    wait(3)
    fakes.voice.state.isStuck = true
    wait(2)
    expect(statuses.at(-1)).toBe('loading')
    fakes.voice.state.isStuck = false
    wait(0.1)
    expect(statuses.at(-1)).toBe('playing')
    fakes.voice.state.isStuck = true
    wait(21)
    expect(statuses.at(-1)).toBe('failed')
  })

  it('tells the story without a sound that is not there, and asks for it again', () => {
    const { listening, statuses, fakes, calls } = setup()
    listening.play()
    wait(1.1)
    fakes.bang.state.isLost = true
    fakes.bang.state.isReady = false
    wait(3.5)
    expect(calls).toEqual(['voice', 'bang'])
    wait(1)
    expect(calls).toEqual(['voice', 'bang', 'bang again'])
    expect(statuses).toEqual(['loading', 'playing'])
    listening.close()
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

  const withMusic = perform(
    {
      lead: 3,
      tail: 1,
      music: [{ sound: 'music', from: 'start', to: 'end' }],
      places: [],
      noises: [],
    },
    voice,
    { music: { file: ['m', 1], seconds: 40, db: -20 } }
  )
  const slowSetup = (slow: { now: boolean }) => {
    const calls: string[] = []
    const statuses: ListeningStatus[] = []
    const log: string[] = []
    const fakes: Record<string, ReturnType<typeof fakeSound>> = {}
    const call = (name: string) => {
      calls.push(name)
      fakes[name] = fakeSound(name, log)
      fakes[name].state.isReady = false
      return fakes[name].player
    }
    const listening = createListening({
      performance: withMusic,
      open: call,
      openVoice: () => call(slow.now ? 'light voice' : 'voice'),
      isSlow: () => slow.now,
      hurry: () => {
        if (slow.now) return false
        return (slow.now = true)
      },
      onStatus: status => statuses.push(status),
      onPage: () => {},
    })
    return { listening, calls, statuses, log, fakes }
  }

  it('on a slow network, begins as soon as the voice is there, and the music joins in', () => {
    const { listening, calls, statuses, log, fakes } = slowSetup({ now: true })
    listening.play()
    wait(1)
    expect(calls).toEqual(['light voice'])
    fakes['light voice'].state.isReady = true
    wait(0.9)
    expect(calls).toEqual(['light voice', 'music'])
    expect(statuses.at(-1)).toBe('playing')
    expect(log).toEqual(['light voice play 0.0'])
    fakes.music.state.isReady = true
    wait(0.1)
    expect(log.at(-1)).toMatch(/^music play/)
    listening.close()
  })

  it('asks for the light voice when the first one makes the story wait', () => {
    const { listening, calls, fakes } = slowSetup({ now: false })
    listening.play()
    wait(1.4)
    expect(calls).toEqual(['voice', 'music'])
    wait(0.3)
    expect(calls).toEqual(['voice', 'music', 'light voice'])
    fakes['light voice'].state.isReady = true
    wait(0.1)
    expect(calls.at(-1)).toBe('music')
    listening.close()
  })

  it('goes on with the light voice where the first one stopped coming', () => {
    const { listening, calls, statuses, log, fakes } = slowSetup({ now: false })
    listening.play()
    wait(0.1)
    fakes.voice.state.isReady = fakes.music.state.isReady = true
    wait(7)
    fakes.voice.state.isStuck = true
    wait(1.7)
    expect(calls.at(-1)).toBe('light voice')
    expect(statuses.at(-1)).toBe('loading')
    fakes['light voice'].state.isReady = true
    wait(0.1)
    expect(log.at(-1)).toMatch(/^light voice play [34]\.\d/)
    expect(statuses.at(-1)).toBe('playing')
    listening.close()
  })

  it('on a slow network, brings the sounds one at a time, once the voice has enough in hand', () => {
    const opened: string[] = []
    const fakes: Record<string, ReturnType<typeof fakeSound>> = {}
    let inHand = 5
    const listening = createListening({
      performance: perform(
        {
          lead: 1,
          tail: 1,
          music: [{ sound: 'music', from: 'start', to: 'end' }],
          places: [{ sound: 'place', from: 'start', to: 'end' }],
          noises: [],
        },
        voice,
        {
          music: { file: ['m', 1], seconds: 40, db: -20 },
          place: { file: ['p', 1], seconds: 40, db: -20 },
        }
      ),
      open: uri => {
        opened.push(uri)
        fakes[uri] = fakeSound(uri, [])
        fakes[uri].state.isReady = false
        return fakes[uri].player
      },
      openVoice: () => ({ ...fakeSound('voice', []).player, inHand: () => inHand }),
      isSlow: () => true,
      onStatus: () => {},
      onPage: () => {},
    })
    listening.play()
    wait(1)
    expect(opened).toEqual([])
    inHand = 12
    wait(1)
    expect(opened).toHaveLength(1)
    fakes[opened[0]].state.isReady = true
    wait(0.2)
    expect(opened).toHaveLength(2)
    listening.close()
  })

  it('asks for a light page once its file makes the story wait, not while it is being made', () => {
    let calls = 0
    let isMade = false
    let light = false
    const listening = createListening({
      performance,
      open: uri => fakeSound(uri, []).player,
      openVoice: () => {
        calls += 1
        return {
          ...fakeSound('voice', []).player,
          ready: () => false,
          missing: () => true,
          coming: () => isMade,
        }
      },
      hurry: () => !light && (light = true),
      onStatus: () => {},
      onPage: () => {},
    })
    listening.play()
    wait(6)
    expect(calls).toBe(1)
    isMade = true
    wait(1.2)
    expect(calls).toBe(1)
    wait(0.5)
    expect(calls).toBe(2)
    listening.close()
  })

  it('does not wait long for a voice cut by a lost network', () => {
    const voiceSound = fakeSound('voice', [])
    const statuses: ListeningStatus[] = []
    createListening({
      performance,
      open: uri => fakeSound(uri, []).player,
      openVoice: () => voiceSound.player,
      isOffline: () => voiceSound.state.isStuck,
      onStatus: status => statuses.push(status),
      onPage: () => {},
    }).play()
    wait(3)
    voiceSound.state.isStuck = true
    wait(5)
    expect(statuses.at(-1)).toBe('loading')
    wait(1.5)
    expect(statuses.at(-1)).toBe('failed')
  })
})
