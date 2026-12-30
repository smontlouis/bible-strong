import { joinPages, openPages, pageWords, type PageVoice, type PlannedPage } from '../pages'
import { createListening, type ListeningStatus, type SoundPlayer } from '../player'
import { perform, type Score } from '../score'

const planned: PlannedPage[] = [
  { seconds: 10, marks: { bang: 4 }, said: [0.6, 9] },
  { seconds: 10, marks: {}, said: [0.6, 9], hard: [[2, 3]] },
  { seconds: 10, marks: {}, said: [0.6, 9] },
]
const made = (page: number, seconds: number): PageVoice => ({
  ...planned[page],
  seconds,
  said: [0.6, seconds - 1],
  file: [`p${page}`, 1],
  words: [2, 10],
})
const sounds = {
  song: { file: ['s', 1] as [string, number], seconds: 60, db: 0 },
  bang: { file: ['b', 1] as [string, number], seconds: 2, db: 0 },
}
const score: Score = {
  lead: 1,
  tail: 1,
  music: [{ sound: 'song', from: 'start', to: 'end' }],
  places: [],
  noises: [{ sound: 'bang', at: 'bang', wait: 2 }],
}

/** Sounds that follow the clock of the test, each of its own length. */
const setup = () => {
  const log: string[] = []
  const pages: (PlannedPage | PageVoice)[] = [...planned]
  const statuses: ListeningStatus[] = []
  const turned: number[] = []
  const open = (uri: string): SoundPlayer => {
    let from = 0
    let since: number | undefined
    const seconds = () => from + (since === undefined ? 0 : (Date.now() - since) / 1000)
    return {
      ready: () => true,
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
      interrupted: () => false,
      failed: () => false,
      close: () => log.push(`${uri} close`),
    }
  }
  const laid = () => perform(score, joinPages(pages), sounds)
  const listening = createListening({
    performance: laid(),
    open,
    openVoice: () => openPages({ pages: () => pages, open: page => open(`page ${page}`) }),
    onStatus: status => statuses.push(status),
    onPage: page => turned.push(page),
  })
  const come = (page: number, seconds: number) => {
    pages[page] = made(page, seconds)
    listening.update(laid())
  }
  return { listening, log, statuses, turned, come }
}
const wait = (seconds: number) => jest.advanceTimersByTime(seconds * 1000)

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

describe('a story told page by page', () => {
  it('puts the pages one after the other', () => {
    const voice = joinPages([made(0, 12), planned[1], planned[2]])
    expect(voice.seconds).toBe(32)
    expect(voice.pages).toEqual([
      [0.6, 11],
      [12.6, 21],
      [22.6, 31],
    ])
    expect(voice.hard).toEqual([[14, 15]])
    expect(voice.joins).toEqual([12, 22])
    expect(pageWords([planned[0], made(1, 12)])).toEqual([[], [10.1, 10.6]])
  })

  it('waits for the first page, then goes over to the next ones without stopping the music', () => {
    const { listening, log, statuses, turned, come } = setup()
    listening.play()
    wait(4)
    // The music has begun a second before the voice, and goes on under the wait.
    expect(statuses).toEqual(['loading', 'playing', 'loading'])
    come(0, 12)
    wait(0.1)
    expect(statuses.at(-1)).toBe('playing')
    come(1, 8)
    wait(16)
    // 1 s before the voice, 2 s for the noise: page 1 is told at 15 s.
    expect(log.filter(line => line.startsWith('page'))).toEqual([
      'page 0 play 0.0',
      expect.stringMatching(/^page 0 stop 4\.0/),
      expect.stringMatching(/^page 0 play 4\.0/),
      expect.stringMatching(/^page 0 stop 1[12]\.\d/),
      'page 0 close',
      'page 1 play 0.0',
    ])
    expect(log.filter(line => line.startsWith('song'))).toEqual(['song play 0.0'])
    expect(turned).toEqual([1])
  })

  it('waits in the middle of the story for a page still being made', () => {
    const { listening, log, statuses, come } = setup()
    come(0, 12)
    listening.play()
    wait(18)
    expect(statuses).toEqual(['loading', 'playing', 'loading'])
    expect(log.filter(line => line.startsWith('song'))).toEqual(['song play 0.0'])
    come(1, 8)
    wait(0.1)
    expect(statuses.at(-1)).toBe('playing')
    expect(log).toContain('page 1 play 0.0')
  })

  it('says so when a page cannot be made, and tries again', () => {
    const { listening, statuses, come } = setup()
    listening.play()
    wait(2)
    listening.giveUp(0, 10)
    expect(statuses.at(-1)).toBe('failed')
    come(0, 12)
    listening.play()
    wait(5)
    // The next one can still come before its turn.
    listening.giveUp(12, 22)
    expect(statuses.at(-1)).toBe('playing')
    wait(12)
    expect(statuses.at(-1)).toBe('loading')
    listening.giveUp(12, 22)
    expect(statuses.at(-1)).toBe('failed')
  })

  it('says so at once in the silence before the first word', () => {
    const { listening, statuses } = setup()
    listening.play()
    wait(0.3)
    expect(statuses.at(-1)).toBe('playing')
    listening.giveUp(0, 10)
    expect(statuses.at(-1)).toBe('failed')
  })

  it('starts at the page the reader is on, before the first ones are made', () => {
    const { listening, log, come } = setup()
    listening.goToPage(2)
    listening.play()
    come(2, 9)
    wait(1)
    expect(log).toContain('page 2 play 0.0')
    // Those come later, longer than guessed: nothing moves.
    come(0, 20)
    wait(1)
    expect(log.filter(line => line.startsWith('page'))).toHaveLength(1)
    expect(listening.page()).toBe(2)
  })

  it('brings the page waited for first, though the next one is made too', () => {
    const pages: (PlannedPage | PageVoice)[] = [...planned]
    const opened: number[] = []
    const here = new Set<number>()
    const voice = openPages({
      pages: () => pages,
      open: page => {
        opened.push(page)
        return {
          ready: () => here.has(page),
          play: () => {},
          stop: () => {},
          setVolume: () => {},
          seconds: () => 0,
          interrupted: () => false,
          failed: () => false,
          close: () => {},
        }
      },
    })
    expect(voice.ready(0.6)).toBe(false)
    pages[1] = made(1, 10)
    voice.renew?.()
    pages[0] = made(0, 10)
    voice.renew?.()
    expect(opened).toEqual([0])
    here.add(0)
    voice.play(0)
    expect(opened).toEqual([0, 1])
  })
})
