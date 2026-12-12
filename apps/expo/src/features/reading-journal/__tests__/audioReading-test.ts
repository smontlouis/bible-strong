import { createAudioReadingTracker } from '../audioReading'

const john3 = { book: 43, chapter: 3 }

describe('createAudioReadingTracker', () => {
  it('reads a recording heard at 80 %, once', () => {
    const onHeard = jest.fn()
    const track = createAudioReadingTracker(onHeard)
    // 100 seconds: 20 stretches of 5 s, 16 needed.
    for (let position = 0; position < 75; position += 1)
      track(john3, 'playing', { kind: 'time', position, duration: 100 })
    expect(onHeard).not.toHaveBeenCalled()
    for (let position = 75; position < 100; position += 1)
      track(john3, 'playing', { kind: 'time', position, duration: 100 })
    expect(onHeard).toHaveBeenCalledTimes(1)
    expect(onHeard).toHaveBeenCalledWith(john3)
  })

  it('does not count a seek to the end, nor what is reached while paused', () => {
    const onHeard = jest.fn()
    const track = createAudioReadingTracker(onHeard)
    track(john3, 'playing', { kind: 'time', position: 0, duration: 100 })
    track(john3, 'playing', { kind: 'time', position: 98, duration: 100 })
    for (let position = 5; position < 100; position += 1)
      track(john3, 'paused', { kind: 'time', position, duration: 100 })
    expect(onHeard).not.toHaveBeenCalled()
  })

  it('counts verses with the device voice, and starts again on another chapter', () => {
    const onHeard = jest.fn()
    const track = createAudioReadingTracker(onHeard)
    for (let index = 0; index < 7; index += 1)
      track(john3, 'playing', { kind: 'verses', index, count: 10, verse: index + 1 })
    track({ book: 43, chapter: 4 }, 'playing', { kind: 'verses', index: 7, count: 10, verse: 8 })
    expect(onHeard).not.toHaveBeenCalled()
  })
})
