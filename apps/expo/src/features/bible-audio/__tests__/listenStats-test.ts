import type { BibleAudioPassage, BibleAudioState } from '../types'
import { CHECKPOINT_MS, createListeningTracker, createMusicTracker } from '../listenStats'

jest.mock('~helpers/analytics', () => ({ trackAnalyticsEvent: jest.fn() }))
jest.mock('../audioCatalog', () => ({ SPEECH_CHOICE: 'speech' }))
jest.mock('../atoms', () => ({}))

const passage = (chapter: number) =>
  ({ version: 'LSG', book: { Numero: 43 }, chapter }) as unknown as BibleAudioPassage

const state = (
  status: BibleAudioState['status'],
  chapter = 1,
  recordingId: string | null = 'lsg-tresorsonore'
) =>
  ({
    passage: passage(chapter),
    source: recordingId ? 'recorded' : 'speech',
    recordingId,
    status,
  }) as BibleAudioState

const setup = () => {
  let time = 0
  const track = jest.fn()
  const tracker = createListeningTracker({
    now: () => time,
    track,
    extras: () => ({ music: false, speed: 1 }),
  })
  return { track, tracker, advance: (seconds: number) => (time += seconds * 1000) }
}

describe('createListeningTracker', () => {
  it('sends the seconds heard by recording when the reader pauses, then a resumed stretch', () => {
    const { track, tracker, advance } = setup()
    tracker.update(state('loading'))
    tracker.update(state('playing'))
    advance(90)
    tracker.update(state('paused'))
    advance(30)
    tracker.update(state('playing'))
    advance(20)
    tracker.update(state('idle'))
    expect(track.mock.calls.map(([call]) => call)).toEqual([
      expect.objectContaining({
        recording: 'lsg-tresorsonore',
        engine: 'recorded',
        book: 43,
        chapter: 1,
        seconds: 90,
        resumed: false,
        end: 'pause',
      }),
      expect.objectContaining({ seconds: 20, resumed: true, end: 'stop' }),
    ])
  })

  it('closes a chapter when the playlist moves on while playing', () => {
    const { track, tracker, advance } = setup()
    tracker.update(state('playing', 1))
    advance(200)
    tracker.update(state('playing', 2))
    advance(10)
    tracker.update(state('ended', 2))
    expect(track).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ chapter: 1, end: 'chapter' })
    )
    expect(track).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ chapter: 2, seconds: 10, resumed: false, end: 'end' })
    )
  })

  it('names the device voice and a switch of recording', () => {
    const { track, tracker, advance } = setup()
    tracker.update(state('playing', 1, null))
    advance(5)
    tracker.update(state('playing', 1, 'dby-bpc'))
    expect(track).toHaveBeenCalledWith(
      expect.objectContaining({ recording: 'speech', engine: 'speech', end: 'switch' })
    )
  })

  it('ignores a tap shorter than two seconds', () => {
    const { track, tracker, advance } = setup()
    tracker.update(state('playing'))
    advance(1)
    tracker.update(state('paused'))
    expect(track).not.toHaveBeenCalled()
  })

  it('cuts a long stretch so that a killed app loses little', () => {
    const { track, tracker, advance } = setup()
    tracker.update(state('playing'))
    advance(CHECKPOINT_MS / 1000)
    tracker.checkpoint(state('playing'))
    advance(60)
    tracker.update(state('paused'))
    expect(track).toHaveBeenNthCalledWith(1, expect.objectContaining({ end: 'checkpoint' }))
    expect(track).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ seconds: 60, resumed: true, end: 'pause' })
    )
  })
})

describe('createMusicTracker', () => {
  it('sends the music heard, and whether the voice played over it', () => {
    let time = 0
    const track = jest.fn()
    const music = createMusicTracker({ now: () => time, track })
    music('playing', 'calm', false)
    time += 40_000
    music('playing', 'calm', true)
    time += 20_000
    music('paused', 'calm', false)
    expect(track).toHaveBeenCalledWith({ music: 'calm', seconds: 60, with_voice: true })
  })
})
