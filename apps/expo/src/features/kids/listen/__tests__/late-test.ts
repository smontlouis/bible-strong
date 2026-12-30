import { openLate } from '../late'
import type { SoundPlayer } from '../player'

const player = () =>
  ({
    ready: jest.fn(() => true),
    play: jest.fn(),
    stop: jest.fn(),
    setVolume: jest.fn(),
    seconds: () => 3,
    interrupted: () => false,
    failed: () => false,
    close: jest.fn(),
  }) satisfies SoundPlayer

describe('a sound brought to the device first', () => {
  it('is ready once it has come, at the volume asked meanwhile', async () => {
    const sound = player()
    const late = openLate(Promise.resolve('file'), () => sound)
    late.setVolume(0.4)
    expect(late.ready()).toBe(false)
    await Promise.resolve()
    expect(late.ready()).toBe(true)
    expect(sound.setVolume).toHaveBeenCalledWith(0.4)
    expect(late.seconds()).toBe(3)
  })

  it('is not opened when nobody waits for it any more', async () => {
    const open = jest.fn(player)
    openLate(Promise.resolve('file'), open).close()
    await Promise.resolve()
    expect(open).not.toHaveBeenCalled()
  })

  it('says that it failed when it does not come', async () => {
    const late = openLate(Promise.reject(new Error('lost')), player)
    await Promise.resolve()
    await Promise.resolve()
    expect(late.failed()).toBe(true)
  })
})
