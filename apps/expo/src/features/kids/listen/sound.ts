import { createAudioPlayer, setAudioModeAsync } from 'expo-audio'

import type { SoundPlayer } from './player'

/** A player told to play may say for a moment that it does not. */
const START_GRACE = 1500

/** The phone's own player. Several at once make the story: the system mixes them. */
export const openSound = (uri: string): SoundPlayer => {
  const player = createAudioPlayer(
    { uri },
    // The voice stops and goes on: the sound must not be handed to another app meanwhile.
    { updateInterval: 1000, keepAudioSessionActive: true }
  )
  let volume = -1
  let askedAt: number | undefined
  // A place asked for while another one is still being reached: only the last one counts.
  let request = 0
  let broken = false
  const subscription = player.addListener('playbackStatusUpdate', ({ didJustFinish, error }) => {
    if (didJustFinish) askedAt = undefined
    if (error) broken = true
  })
  return {
    ready: () => player.isLoaded,
    play: from => {
      const mine = ++request
      askedAt = Date.now()
      // Reaching a place takes a moment: a sound already there starts at once.
      if (from === undefined || Math.abs(from - player.currentTime) < 0.05) player.play()
      else
        void player.seekTo(from, 0, 0).then(() => {
          if (mine === request) player.play()
        })
    },
    stop: () => {
      request += 1
      askedAt = undefined
      player.pause()
    },
    setVolume: next => {
      const value = Math.min(1, next)
      if (Math.abs(value - volume) < 0.002) return
      volume = value
      player.volume = value
    },
    seconds: () => player.currentTime,
    interrupted: () =>
      askedAt !== undefined &&
      Date.now() - askedAt > START_GRACE &&
      player.isLoaded &&
      !player.playing &&
      !player.isBuffering,
    failed: () => broken,
    close: () => {
      request += 1
      subscription.remove()
      player.remove()
    },
  }
}

/** The phone's player already lets a file be heard while it comes. */
export const openVoice = openSound

/** Heard with the phone on silent, as the rest of the app; another app's sound gives way. */
export const takeSound = () =>
  setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
  })
