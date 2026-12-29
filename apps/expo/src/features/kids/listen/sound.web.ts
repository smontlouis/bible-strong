import type { SoundPlayer } from './player'

/**
 * The browser's own mixer rather than its audio tags: Safari on an iPhone does not let a page
 * change the volume of a tag.
 */
let context: AudioContext | undefined
const getContext = () => (context ??= new AudioContext())

/** Too short to be heard, long enough for a sound cut in its middle not to click. */
const EDGE = 0.012
/** What a voice has in hand before it speaks, in seconds: the sounds then share the network. */
const IN_HAND = 5

const warn = (error: unknown) => console.warn('[Kids] A sound did not come:', error)

/** Decoded once for the players that share a file, and let go with the last of them. */
const decoded = new Map<
  string,
  { users: number; loading: Promise<AudioBuffer>; request: AbortController }
>()
const load = async (uri: string, signal: AbortSignal) => {
  const response = await fetch(uri, { signal })
  if (!response.ok) throw new Error(`KIDS_SOUND_${response.status}`)
  return getContext().decodeAudioData(await response.arrayBuffer())
}
const borrow = (uri: string) => {
  let one = decoded.get(uri)
  if (!one) {
    const request = new AbortController()
    one = { users: 0, loading: load(uri, request.signal), request }
    decoded.set(uri, one)
  }
  one.users += 1
  return one.loading
}
const giveBack = (uri: string) => {
  const one = decoded.get(uri)
  if (!one || --one.users > 0) return
  decoded.delete(uri)
  one.request.abort()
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
    error => closed || warn(error)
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

/**
 * The voice, heard while it still comes: it lasts minutes, and a slow network would take long to
 * bring it whole. A tag knows how to do that; its sound goes through the mixer like the others.
 */
export const openVoice = (uri: string): SoundPlayer => {
  const mixer = getContext()
  const gain = mixer.createGain()
  const edge = mixer.createGain()
  const tag = new Audio()
  tag.crossOrigin = 'anonymous'
  tag.preload = 'auto'
  tag.src = uri
  mixer.createMediaElementSource(tag).connect(edge).connect(gain).connect(mixer.destination)
  tag.onerror = () => warn(tag.error)
  let playing = false
  // Safari brings a tag its file, and lets it play later, only once it was started in a tap: it is
  // started now, unheard, and waits at its beginning.
  edge.gain.value = 0
  tag.onplaying = () => {
    if (playing) return
    tag.pause()
    tag.currentTime = 0
  }
  tag.play().catch(() => {})
  let pausing: ReturnType<typeof setTimeout> | undefined
  let stoppedAt = 0
  const ramp = (to: number) => {
    edge.gain.setValueAtTime(1 - to, mixer.currentTime)
    edge.gain.linearRampToValueAtTime(to, mixer.currentTime + EDGE)
  }
  const stop = () => {
    if (!playing) return
    playing = false
    stoppedAt = tag.currentTime
    ramp(0)
    pausing = setTimeout(() => tag.pause(), EDGE * 1000)
  }
  return {
    ready: (from = tag.currentTime) => {
      // Going there is what brings it.
      if (!playing && Math.abs(tag.currentTime - from) > 0.25) tag.currentTime = from
      if (tag.readyState === HTMLMediaElement.HAVE_ENOUGH_DATA) return true
      const { buffered, currentTime: here } = tag
      return Array.from({ length: buffered.length }, (_, part) => part).some(
        part =>
          buffered.start(part) <= here &&
          buffered.end(part) > Math.min(here + IN_HAND, tag.duration - 0.1)
      )
    },
    play: from => {
      clearTimeout(pausing)
      if (from !== undefined) tag.currentTime = from
      if (!playing) ramp(1)
      playing = true
      // Refused, or stopped before it began: `interrupted` tells it.
      tag.play().catch(() => {})
    },
    stop,
    setVolume: next => gain.gain.setValueAtTime(next, mixer.currentTime),
    seconds: () => (playing ? tag.currentTime : stoppedAt),
    // A call on an iPhone stops the mixer, the keys of a headset the tag.
    interrupted: () => playing && (mixer.state !== 'running' || (tag.paused && !tag.ended)),
    close: () => {
      stop()
      clearTimeout(pausing)
      tag.onerror = tag.onplaying = null
      setTimeout(() => {
        tag.pause()
        // Without an address, the rest of the file is no longer asked for.
        tag.removeAttribute('src')
        tag.load()
        gain.disconnect()
      }, 100)
    },
  }
}

/** The mixer starts only from a tap on the page. */
export const takeSound = () => getContext().resume()
