import { pageAt, pieceVolume, toldAt, type Performance, type Piece, type Told } from './score'

/** One sound file being played: the browser's and the phone's each have their own (sound.ts). */
export type SoundPlayer = {
  ready: () => boolean
  /** From a second of its file; without one, from where it stopped. */
  play: (from?: number) => void
  stop: () => void
  setVolume: (volume: number) => void
  seconds: () => number
  /** Stopped by something else than this app: a call, another app taking the sound. */
  interrupted: () => boolean
  close: () => void
}

export type ListeningStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'failed'

/** The level the whole is played at: several sounds at once stay under what a speaker can give. */
const LEVEL = 0.8
/** A sound is opened this long before it is heard. */
const AHEAD = 15
/** Until the voice comes, only what is heard with its first words shares the network with it. */
const AT_ONCE = 1
const TICK = 40
/** What has not come by then does not hold the story back; the voice itself gives up later. */
const SOUNDS_WAIT = 6_000
const VOICE_WAIT = 20_000

/**
 * Plays a performance. The voice is the clock while it speaks, so a slow network never parts it
 * from its sounds; a timer is, while it keeps silent.
 */
export const createListening = ({
  performance,
  voiceUri,
  soundUri,
  open,
  openVoice = open,
  now = Date.now,
  onStatus,
  onPage,
  onTold,
}: {
  performance: Performance
  voiceUri: string
  soundUri: (sound: string) => string
  open: (uri: string) => SoundPlayer
  /** The voice is long: it can be heard before all of it has come. */
  openVoice?: (uri: string) => SoundPlayer
  now?: () => number
  onStatus: (status: ListeningStatus) => void
  /** The page the voice comes to; the number of pages once it is over. */
  onPage: (page: number) => void
  /** Where the voice is, as it goes. */
  onTold?: (told: Told) => void
}) => {
  const { speech, pieces, seconds: end } = performance
  let status: ListeningStatus = 'idle'
  let time = 0
  let page = 0
  let voice: SoundPlayer | undefined
  /** The stretch being spoken. */
  let speaking: number | undefined
  let last = 0
  let loadingSince = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const opened = new Map<Piece, { player: SoundPlayer; playing: boolean }>()

  const tell = (next: ListeningStatus) => {
    if (next === status) return
    status = next
    onStatus(next)
  }
  const isOver = (piece: Piece) => time >= piece.at + piece.seconds
  const isDue = (piece: Piece) => time >= piece.at && !isOver(piece)
  const close = (piece: Piece) => {
    opened.get(piece)?.player.close()
    opened.delete(piece)
  }

  /** Opens what is heard soon, and lets go of the rest. */
  const prepare = () => {
    const ahead = status === 'playing' || voice?.ready() ? AHEAD : AT_ONCE
    for (const piece of pieces) {
      if (isOver(piece) || time <= piece.at - AHEAD) close(piece)
      else if (time > piece.at - ahead && !opened.has(piece))
        opened.set(piece, { player: open(soundUri(piece.sound)), playing: false })
    }
  }

  const playPieces = () => {
    for (const [piece, one] of opened) {
      if (!isDue(piece)) continue
      one.player.setVolume(LEVEL * pieceVolume(piece, time))
      if (one.playing || !one.player.ready()) continue
      one.playing = true
      one.player.play(piece.from + time - piece.at)
    }
  }

  const speak = () => {
    const index = speech.findIndex(({ at, from, to }) => time >= at && time < at + to - from)
    if (index === speaking) return
    speaking = index < 0 ? undefined : index
    if (speaking === undefined) voice?.stop()
    else {
      const stretch = speech[speaking]
      const from = stretch.from + time - stretch.at
      // Going on from where it stopped is seamless, going to a place is not.
      const goesOn = Math.abs((voice?.seconds() ?? 0) - from) < 0.25
      voice?.play(goesOn ? undefined : from)
    }
  }

  const stopAll = () => {
    clearTimeout(timer)
    voice?.stop()
    speaking = undefined
    for (const one of opened.values()) {
      if (one.playing) one.player.stop()
      one.playing = false
    }
  }

  const move = () => {
    const clock = now()
    const elapsed = (clock - last) / 1000
    last = clock
    const stretch = speaking === undefined ? undefined : speech[speaking]
    if (!stretch) {
      time += elapsed
      return
    }
    const said = voice!.seconds()
    // A voice asked for another place says the former one for a moment.
    if (said < stretch.from - 0.3 || said > stretch.to + 1) return
    // A file can end a little before its last second: the timer finishes the stretch.
    if (stretch.to - said < 0.3) time += elapsed
    else time = Math.max(time, stretch.at + Math.min(said, stretch.to) - stretch.from)
  }

  const tick = () => {
    if (voice!.interrupted() && speaking !== undefined) return pause()
    move()
    if (time >= end) {
      stopAll()
      for (const piece of [...opened.keys()]) close(piece)
      page = performance.pages.length - 1
      tell('ended')
      onTold?.(toldAt(performance, end))
      onPage(page)
      return
    }
    speak()
    prepare()
    playPieces()
    const current = pageAt(performance, time)
    if (current !== page) {
      page = current
      onPage(page)
    }
    onTold?.(toldAt(performance, time))
    const stretch = speaking === undefined ? undefined : speech[speaking]
    const left = stretch ? (stretch.at + stretch.to - stretch.from - time) * 1000 : TICK
    timer = setTimeout(tick, Math.max(8, Math.min(TICK, left)))
  }

  const start = () => {
    const waited = now() - loadingSince
    prepare()
    const soundsReady = [...opened].every(
      ([piece, { player }]) => piece.at > time + AT_ONCE || player.ready()
    )
    if (voice!.ready() && (soundsReady || waited > SOUNDS_WAIT)) {
      last = now()
      tell('playing')
      tick()
    } else if (waited > VOICE_WAIT) {
      stopAll()
      tell('failed')
    } else timer = setTimeout(start, TICK)
  }

  const play = () => {
    if (status === 'playing' || status === 'loading') return
    if (status === 'failed') {
      voice?.close()
      voice = undefined
    }
    if (status === 'ended') time = page = 0
    if (!voice) {
      voice = openVoice(voiceUri)
      voice.setVolume(LEVEL)
    }
    loadingSince = now()
    tell('loading')
    onTold?.(toldAt(performance, time))
    start()
  }

  function pause() {
    if (status !== 'playing' && status !== 'loading') return
    stopAll()
    tell('paused')
  }

  return {
    play,
    pause,
    /** Goes to the beginning of a page the reader turned to. */
    goToPage: (next: number) => {
      const goesOn = status === 'playing' || status === 'loading'
      stopAll()
      page = Math.min(next, performance.pages.length - 2)
      time = performance.pages[page]
      onTold?.(toldAt(performance, time))
      if (status === 'ended' || goesOn) tell('paused')
      if (goesOn) play()
    },
    /** The page the voice is on. */
    page: () => page,
    close: () => {
      stopAll()
      voice?.close()
      for (const piece of [...opened.keys()]) close(piece)
    },
  }
}

export type Listening = ReturnType<typeof createListening>
