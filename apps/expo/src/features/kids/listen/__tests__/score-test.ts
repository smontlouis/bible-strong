import {
  pageAt,
  perform,
  pieceVolume,
  toldAt,
  volumeAt,
  type Recording,
  type Score,
  type Voice,
} from '../score'

const voice: Voice = {
  file: ['v', 1],
  seconds: 100,
  marks: { whale: 20, song: 40, war: 65 },
  pages: [
    [0.2, 30],
    [32, 60],
    [62, 99],
  ],
  hard: [[64, 70]],
}
const sounds = {
  calm: { file: ['c', 1] as [string, number], seconds: 60, db: -6 },
  sea: { file: ['s', 1] as [string, number], seconds: 20, db: 0 },
  splash: { file: ['p', 1] as [string, number], seconds: 3, db: -12 },
}
const score: Score = {
  lead: 3,
  tail: 5,
  music: [{ sound: 'calm', from: 'page-2', to: 'end' }],
  places: [{ sound: 'sea', from: 'start', to: 'end-page-1' }],
  noises: [
    { sound: 'splash', at: 'whale', wait: 2 },
    { at: 'song', wait: 5, music: true },
    { sound: 'splash', at: 'war' },
  ],
}

describe('a score laid on a voice', () => {
  const performance = perform(score, voice, sounds)

  it('makes the voice wait where the score asks for it', () => {
    expect(performance.speech).toEqual([
      { at: 3, from: 0, to: 20 },
      { at: 25, from: 20, to: 40 },
      { at: 50, from: 40, to: 100 },
    ])
    expect(performance.seconds).toBe(115)
  })

  it('turns each page a little before its first word', () => {
    expect(performance.pages).toEqual([0, 36.4, 71.4, 115])
    expect(pageAt(performance, 36.3)).toBe(0)
    expect(pageAt(performance, 36.5)).toBe(1)
    expect(pageAt(performance, 115)).toBe(3)
  })

  it('says where the voice is, which stays on its word while it waits', () => {
    expect(toldAt(performance, 1)).toEqual({ page: 0, progress: 1 / 36.4, second: -1 })
    expect(toldAt(performance, 24).second).toBe(20)
    expect(toldAt(performance, 26).second).toBe(21)
    expect(toldAt(performance, 115)).toEqual({ page: 3, progress: 1, second: 100 })
  })

  it('starts a noise where the voice stops for it', () => {
    const splash = performance.pieces.find(({ sound }) => sound === 'splash')!
    expect(splash.at).toBe(23)
    expect(pieceVolume(splash, 24)).toBeCloseTo(0.251, 3)
  })

  it('plays a short sound again under its own end', () => {
    const sea = performance.pieces.filter(({ sound }) => sound === 'sea')
    expect(sea.map(({ at, seconds }) => [at, seconds])).toEqual([
      [0, 20],
      [17, 20],
      [34, 4],
    ])
    // At the seam one leaves as the other comes.
    expect(pieceVolume(sea[0], 18.5) + pieceVolume(sea[1], 18.5)).toBeCloseTo(1, 1)
  })

  it('makes room for a noise, and none when the voice waits for the music', () => {
    const room = performance.pieces.find(({ sound }) => sound === 'calm')!.volumes[2]
    expect(volumeAt(room, 24)).toBeCloseTo(0.251, 3)
    expect(volumeAt(room, 34)).toBeCloseTo(0.562, 3)
    expect(volumeAt(room, 47)).toBe(1)
  })

  it('makes the voice wait at the beginning, between two pages and at the end', () => {
    const at = (mark: string, recording: Recording = voice) => {
      const { speech, pieces, pages, seconds } = perform(
        { ...score, music: [], places: [], noises: [{ sound: 'splash', at: mark, wait: 2 }] },
        recording,
        sounds
      )
      return { speech, splash: pieces[0].at, page: pages[1], seconds }
    }
    const between = {
      speech: [
        { at: 3, from: 0, to: 31 },
        { at: 36, from: 31, to: 100 },
      ],
      splash: 34,
      page: 36.4,
      seconds: 110,
    }
    expect(at('page-2')).toEqual(between)
    expect(at('end-page-1')).toEqual(between)
    expect(at('start')).toMatchObject({ speech: [{ at: 5, from: 0, to: 100 }], splash: 3 })
    expect(at('page-1')).toEqual(at('start'))
    expect(at('end')).toMatchObject({ speech: [{ at: 3, from: 0, to: 100 }], splash: 103 })
    expect(at('end-page-3')).toEqual(at('end'))
    // The last word of a page said to end after the next one begins: that one is not cut.
    const tight: Recording = { ...voice, pages: [[0.2, 32.3], ...voice.pages.slice(1)] }
    expect(at('end-page-1', tight).speech[0].to).toBe(32)
    // Made page by page, the voice waits where a file ends.
    expect(at('page-2', { ...voice, joins: [31.5, 61] }).speech[0].to).toBe(31.5)
  })

  it('starts a noise with a page, without a wait', () => {
    const noises = [{ sound: 'splash', at: 'page-2' }]
    const { pieces, speech } = perform({ ...score, music: [], places: [], noises }, voice, sounds)
    expect(pieces[0].at).toBe(34)
    expect(speech).toEqual([{ at: 3, from: 0, to: 100 }])
  })

  it('leaves out the hard sentences and their noises when the page does', () => {
    const soft = perform(score, voice, sounds, { withoutHard: true })
    expect(soft.seconds).toBe(109)
    expect(soft.speech.slice(2)).toEqual([
      { at: 50, from: 40, to: 64 },
      { at: 74, from: 70, to: 100 },
    ])
    expect(soft.pieces.filter(({ sound }) => sound === 'splash')).toHaveLength(1)
  })
})
