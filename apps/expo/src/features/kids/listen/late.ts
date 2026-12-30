import type { SoundPlayer } from './player'

/** A sound whose address comes later: its file is being brought to this device first. */
export const openLate = (
  coming: Promise<string>,
  open: (uri: string) => SoundPlayer
): SoundPlayer => {
  let sound: SoundPlayer | undefined
  let volume: number | undefined
  let closed = false
  let lost = false
  coming.then(
    uri => {
      if (closed) return
      sound = open(uri)
      if (volume !== undefined) sound.setVolume(volume)
    },
    () => (lost = true)
  )
  return {
    ready: from => sound?.ready(from) ?? false,
    play: from => sound?.play(from),
    stop: () => sound?.stop(),
    setVolume: next => {
      volume = next
      sound?.setVolume(next)
    },
    seconds: () => sound?.seconds() ?? 0,
    interrupted: () => sound?.interrupted() ?? false,
    failed: () => lost || !!sound?.failed(),
    close: () => {
      closed = true
      sound?.close()
    },
  }
}
