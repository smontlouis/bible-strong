import { createAudioPlayer } from 'expo-audio'

import { openSound } from '../sound'

jest.mock('expo-audio', () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn() }))

const phonePlayer = () => {
  const player = {
    currentTime: 0,
    isLoaded: true,
    playing: false,
    isBuffering: false,
    volume: 1,
    play: jest.fn(),
    pause: jest.fn(),
    remove: jest.fn(),
    seekTo: jest.fn(() => Promise.resolve()),
    addListener: () => ({ remove: jest.fn() }),
  }
  jest.mocked(createAudioPlayer).mockReturnValue(player as never)
  return player
}

describe('openSound on a phone', () => {
  it('starts at once when it is already at the place asked for', () => {
    const player = phonePlayer()
    openSound('voice.mp3').play(0)
    expect(player.seekTo).not.toHaveBeenCalled()
    expect(player.play).toHaveBeenCalledTimes(1)
  })

  it('goes back to the beginning when asked, even after being heard', async () => {
    const player = phonePlayer()
    const sound = openSound('voice.mp3')
    player.currentTime = 42
    sound.play(0)
    expect(player.seekTo).toHaveBeenCalledWith(0, 0, 0)
    expect(player.play).not.toHaveBeenCalled()
    await Promise.resolve()
    expect(player.play).toHaveBeenCalledTimes(1)
  })

  it('goes on from where it stopped when no place is given', () => {
    const player = phonePlayer()
    const sound = openSound('voice.mp3')
    player.currentTime = 42
    sound.play()
    expect(player.seekTo).not.toHaveBeenCalled()
    expect(player.play).toHaveBeenCalledTimes(1)
  })
})
