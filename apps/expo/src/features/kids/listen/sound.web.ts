import type { SoundPlayer } from './player'

/**
 * The browser's own mixer rather than its audio tags: Safari on an iPhone does not let a page
 * change the volume of a tag.
 */
let context: AudioContext | undefined
const getContext = () => (context ??= new AudioContext())

/** Too short to be heard, long enough for a sound cut in its middle not to click. */
const EDGE = 0.012

/** Decoded once for the players that share a file, and let go with the last of them. */
const decoded = new Map<string, { users: number; loading: Promise<AudioBuffer> }>()
const borrow = (uri: string) => {
  const one = decoded.get(uri) ?? {
    users: 0,
    loading: fetch(uri).then(async response => {
      if (!response.ok) throw new Error(`KIDS_SOUND_${response.status}`)
      return getContext().decodeAudioData(await response.arrayBuffer())
    }),
  }
  one.users += 1
  decoded.set(uri, one)
  return one.loading
}
const giveBack = (uri: string) => {
  const one = decoded.get(uri)
  if (one && --one.users === 0) decoded.delete(uri)
}

export const openSound = (uri: string): SoundPlayer => {
  const mixer = getContext()
  const gain = mixer.createGain()
  gain.connect(mixer.destination)
  let volume = 0
  let buffer: AudioBuffer | undefined
  let closed = false
  borrow(uri).then(
    loaded => (buffer = loaded),
    error => console.warn('[Kids] A sound did not come:', error)
  )
  let playing:
    | { source: AudioBufferSourceNode; edge: GainNode; at: number; from: number }
    | undefined
  let stoppedAt = 0
  const seconds = () =>
    playing
      ? Math.min(buffer!.duration, playing.from + Math.max(0, mixer.currentTime - playing.at))
      : stoppedAt
  const stop = () => {
    if (!playing) return
    stoppedAt = seconds()
    const { source, edge } = playing
    edge.gain.setValueAtTime(1, mixer.currentTime)
    edge.gain.linearRampToValueAtTime(0, mixer.currentTime + EDGE)
    source.stop(mixer.currentTime + EDGE)
    playing = undefined
  }
  return {
    ready: () => !!buffer,
    play: (from = stoppedAt) => {
      if (!buffer || closed) return
      stop()
      const source = mixer.createBufferSource()
      const edge = mixer.createGain()
      source.buffer = buffer
      source.connect(edge).connect(gain)
      const at = mixer.currentTime
      edge.gain.setValueAtTime(0, at)
      edge.gain.linearRampToValueAtTime(1, at + EDGE)
      gain.gain.setValueAtTime(volume, at)
      source.start(at, Math.min(from, buffer.duration))
      playing = { source, edge, at, from }
    },
    stop,
    setVolume: next => {
      if (Math.abs(next - volume) < 0.002) return
      volume = next
      if (playing) gain.gain.setTargetAtTime(volume, mixer.currentTime, 0.02)
    },
    seconds,
    // A call on an iPhone stops the whole mixer.
    interrupted: () => !!playing && mixer.state !== 'running',
    close: () => {
      closed = true
      stop()
      giveBack(uri)
      setTimeout(() => gain.disconnect(), 100)
    },
  }
}

/** The mixer starts only from a tap on the page. */
export const takeSound = () => getContext().resume()
