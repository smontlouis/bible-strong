import {
  pageAt,
  pieceVolume,
  placeOf,
  timeOf,
  toldAt,
  type Performance,
  type Piece,
  type Told,
} from './score'

/** One sound file being played: the browser's and the phone's each have their own (sound.ts). */
export type SoundPlayer = {
  /** Whether it can be heard, from a second of its file or from where it is. */
  ready: (from?: number) => boolean
  /** From a second of its file; without one, from where it stopped. */
  play: (from?: number) => void
  stop: () => void
  setVolume: (volume: number) => void
  seconds: () => number
  /** Stopped by something else than this app: a call, another app taking the sound. */
  interrupted: () => boolean
  /** Its file is not there, or was lost on its way: it will not be heard without being opened again. */
  failed: (from?: number) => boolean
  close: () => void
}
/** A voice made as it is listened to: what comes next may not be there yet. */
export type VoicePlayer = SoundPlayer & {
  missing?: (from: number) => boolean
  /** What comes next is made, and on its way. */
  coming?: () => boolean
  /** The seconds of it already here after the one being said, where it is known. */
  inHand?: () => number
  /** More of it has come. */
  renew?: () => void
}

/** How loud the voice is, and all that is heard under it; 1 is the level they were made for. */
export type Volumes = { voice: number; background: number }

export type ListeningStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'failed'

/** The level the whole is played at: several sounds at once stay under what a speaker can give. */
const LEVEL = 0.8
/** A sound is opened this long before it is heard. */
const AHEAD = 15
/** Until the voice comes, only what is heard with its first words shares the network with it. */
const AT_ONCE = 1
const TICK = 40
/** What has not come by then does not hold the story back; the voice itself gives up later. */
const SOUNDS_WAIT = 3_000
/** On a slow network they come after the voice, and only those already here are waited for. */
const SOUNDS_HERE = 400
/** There, they come one at a time, and only while the voice has so many seconds in hand. */
const VOICE_FIRST = 10
/** A voice that makes the story wait so long at its beginning is asked in its light version. */
const HURRY = 1_500
/** Before the first word, when no music comes with the silence. */
const BREATH = 0.3
/** A sound that comes late does not burst in, in seconds; a short one does not wait. */
const JOINS = 1.5
const SHORT = 6
const VOICE_WAIT = 20_000
/** Without a network it will not come: a short cut alone is worth a wait. */
const OFFLINE_WAIT = 6_000
/** A page still being made takes longer: whoever asks for it says when it will not come. */
const PAGE_WAIT = 45_000
/** Told to speak, a voice that says nothing for so long is waiting for its file. */
const SILENT = 1_500
/** A sound that did not come is asked again this much later, a few times. */
const SOUND_AGAIN = 4_000
const SOUND_TRIES = 3
/** Seconds after the beginning of a sentence during which going back means the one before. */
const BACK_AGAIN = 1.6

/**
 * Plays a performance. The voice is the clock while it speaks, so a slow network never parts it
 * from its sounds; a timer is, while it keeps silent.
 */
export const createListening = ({
  performance: planned,
  open,
  openVoice,
  isSlow = () => false,
  hurry,
  isOffline = () => false,
  volumes: wanted = { voice: 1, background: 1 },
  now = Date.now,
  onStatus,
  onPage,
  onTold,
  onFail,
}: {
  performance: Performance
  /** `again`: what was opened before failed. */
  open: (sound: string, again: boolean) => SoundPlayer
  openVoice: (again: boolean) => VoicePlayer
  /** The network is too slow for the voice and the sounds together. */
  isSlow?: () => boolean
  /** The voice makes the story wait: whether a lighter one can be opened in its place. */
  hurry?: () => boolean
  isOffline?: () => boolean
  volumes?: Volumes
  now?: () => number
  onStatus: (status: ListeningStatus) => void
  /** The page the voice comes to; the number of pages once it is over. */
  onPage: (page: number) => void
  /** Where the voice is, as it goes. */
  onTold?: (told: Told) => void
  /** Just before the status says it: why, when somebody knows. */
  onFail?: (reason?: unknown) => void
}) => {
  let performance = planned
  let volumes = wanted
  let status: ListeningStatus = 'idle'
  let time = 0
  let page = 0
  let voice: VoicePlayer | undefined
  /** The stretch being spoken. */
  let speaking: number | undefined
  let last = 0
  let loadingSince = 0
  /** Since when the voice waited for is here. */
  let voiceSince: number | undefined
  /** Since when its file is on its way. */
  let comingSince: number | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  /** The last second the voice was heard at, and when. */
  let heard = 0
  let heardAt = 0
  /** Where the voice was lost and opened again: lost there once more, it is given up. */
  let brokeAt: number | undefined
  type Opened = {
    player: SoundPlayer
    playing: boolean
    tries: number
    again?: number
    /** Not here at its time, or since when it is. */
    late?: true | number
  }
  const opened = new Map<Piece, Opened>()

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
    const told = status === 'playing' || voice?.ready()
    const slow = isSlow()
    const ahead = told ? AHEAD : slow ? -Infinity : AT_ONCE
    for (const piece of performance.pieces)
      if (isOver(piece) || time <= piece.at - AHEAD) close(piece)
    const wanted = performance.pieces
      .filter(piece => time > piece.at - ahead && !isOver(piece) && !opened.has(piece))
      .sort((a, b) => a.at - b.at)
    const isBusy = () =>
      !!voice?.missing?.(nextWord()) ||
      (voice?.inHand?.() ?? Infinity) < VOICE_FIRST ||
      [...opened.values()].some(({ player }) => !player.ready() && !player.failed())
    for (const piece of wanted) {
      if (slow && isBusy()) break
      opened.set(piece, { player: open(piece.sound, false), playing: false, tries: 1 })
    }
    // The story never waits for a sound that failed: it joins in if it comes at last.
    for (const [piece, one] of opened) {
      if (one.tries >= SOUND_TRIES || !one.player.failed()) continue
      one.again ??= now() + SOUND_AGAIN
      if (now() < one.again) continue
      one.player.close()
      opened.set(piece, { player: open(piece.sound, true), playing: false, tries: one.tries + 1 })
    }
  }

  const playPieces = () => {
    for (const [piece, one] of opened) {
      if (!isDue(piece)) continue
      const ready = one.playing || one.player.ready()
      if (!ready && piece.seconds > SHORT) one.late = true
      if (ready && one.late === true) one.late = time
      const joined = typeof one.late === 'number' ? Math.min(1, (time - one.late) / JOINS) : 1
      one.player.setVolume(LEVEL * volumes.background * pieceVolume(piece, time) * joined)
      if (one.playing || !ready) continue
      one.playing = true
      one.player.play(piece.from + time - piece.at)
    }
  }

  /** The second of the voice that is said now, or next. */
  const nextWord = () => {
    const next = performance.speech.find(({ at, from, to }) => time < at + to - from)
    return next ? next.from + Math.max(0, time - next.at) : 0
  }

  const stretchAt = (seconds: number) =>
    performance.speech.findIndex(({ at, from, to }) => seconds >= at && seconds < at + to - from)

  const speak = () => {
    const index = stretchAt(time)
    if (index === speaking) return
    speaking = index < 0 ? undefined : index
    if (speaking === undefined) voice?.stop()
    else {
      const stretch = performance.speech[speaking]
      const from = stretch.from + time - stretch.at
      // Going on from where it stopped is seamless, going to a place is not.
      const goesOn = Math.abs((voice?.seconds() ?? 0) - from) < 0.25
      voice?.play(goesOn ? undefined : from)
      heard = -1
      heardAt = now()
    }
  }

  const hush = () => {
    clearTimeout(timer)
    voice?.stop()
    speaking = undefined
  }
  const stopAll = () => {
    hush()
    for (const one of opened.values()) {
      if (one.playing) one.player.stop()
      one.playing = false
      one.late = undefined
    }
  }

  const move = () => {
    const clock = now()
    const elapsed = (clock - last) / 1000
    last = clock
    const stretch = speaking === undefined ? undefined : performance.speech[speaking]
    if (!stretch) {
      time += elapsed
      return
    }
    const said = voice!.seconds()
    if (said !== heard) heardAt = clock
    heard = said
    // A voice asked for another place says the former one for a moment.
    if (said < stretch.from - 0.3 || said > stretch.to + 1) return
    // A file can end a little before its last second: the timer finishes the stretch.
    if (stretch.to - said < 0.3) {
      time += elapsed
      heardAt = clock
    } else time = Math.max(time, stretch.at + Math.min(said, stretch.to) - stretch.from)
  }

  const tick = () => {
    if (voice!.interrupted() && speaking !== undefined) return pause()
    move()
    if (voice!.failed(nextWord())) return recover()
    const silent = speaking === undefined ? 0 : last - heardAt
    if (silent > SILENT && lighten()) return wait()
    if (silent > (isOffline() ? OFFLINE_WAIT : VOICE_WAIT)) return fail()
    // It goes on by itself once more of its file has come.
    tell(silent > SILENT ? 'loading' : 'playing')
    const { seconds: end } = performance
    if (time >= end) {
      stopAll()
      for (const piece of [...opened.keys()]) close(piece)
      page = performance.pages.length - 1
      tell('ended')
      onTold?.(toldAt(performance, end))
      onPage(page)
      return
    }
    // What it says next is still being made: the story waits for it, over the sounds of the moment.
    const next = stretchAt(time)
    if (next >= 0 && next !== speaking && voice!.missing?.(nextWord())) {
      hush()
      return wait()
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
    const stretch = speaking === undefined ? undefined : performance.speech[speaking]
    const left = stretch ? (stretch.at + stretch.to - stretch.from - time) * 1000 : TICK
    timer = setTimeout(tick, Math.max(8, Math.min(TICK, left)))
  }

  const fail = (reason?: unknown) => {
    stopAll()
    onFail?.(reason)
    tell('failed')
  }

  const callVoice = (again: boolean) => {
    voice?.close()
    voice = openVoice(again)
    comingSince = undefined
    voice.setVolume(LEVEL * volumes.voice)
  }

  /** The rest of the story goes on with a lighter voice, and the sounds leave it the network. */
  const lighten = () => {
    if (!hurry?.()) return false
    hush()
    for (const [piece, { player }] of [...opened]) if (!player.ready()) close(piece)
    callVoice(false)
    return true
  }

  /** The voice was lost: it is opened again where it was, once. */
  const recover = () => {
    if (brokeAt !== undefined && Math.abs(time - brokeAt) < 1) return fail()
    brokeAt = time
    hush()
    callVoice(true)
    wait()
  }

  /** The silence before the first words is for the music: without it, the story begins. */
  const skipSilence = () => {
    const due = performance.pieces.filter(isDue)
    if (!due.length || due.some(piece => opened.get(piece)?.player.ready())) return
    const next = performance.speech.find(({ at }) => at > time)
    if (next && stretchAt(time) < 0 && pageAt(performance, next.at) === page)
      time = Math.max(time, next.at - BREATH)
  }

  /** Whether its file keeps the story waiting: a page still being made would not come sooner. */
  const isLate = (voiceReady: boolean) => {
    if (voiceReady || (voice!.missing && !voice!.coming?.())) comingSince = undefined
    else comingSince ??= now()
    return comingSince !== undefined && now() - comingSince > HURRY
  }

  const start = () => {
    const waited = now() - loadingSince
    if (voice!.failed(nextWord())) return recover()
    prepare()
    const soundsReady = [...opened].every(
      ([piece, { player }]) => piece.at > time + AT_ONCE || player.ready() || player.failed()
    )
    // The sounds before the first word are heard while it is being made.
    const voiceReady = voice!.ready(nextWord())
    if (voiceReady) voiceSince ??= now()
    const canSpeak = voiceReady || (!!voice!.missing && stretchAt(time) < 0)
    const patient = isSlow() ? now() - (voiceSince ?? now()) < SOUNDS_HERE : waited < SOUNDS_WAIT
    if (canSpeak && (soundsReady || !patient)) {
      if (voiceReady) skipSilence()
      last = now()
      tell('playing')
      tick()
    } else if (waited > (isOffline() ? OFFLINE_WAIT : voice!.missing ? PAGE_WAIT : VOICE_WAIT))
      fail()
    else if (isLate(voiceReady) && lighten()) wait()
    else timer = setTimeout(start, TICK)
  }

  function wait() {
    loadingSince = now()
    voiceSince = undefined
    tell('loading')
    onTold?.(toldAt(performance, time))
    start()
  }

  const play = () => {
    if (status === 'playing' || status === 'loading') return
    const again = status === 'failed'
    if (again) for (const [piece, { player }] of [...opened]) if (player.failed()) close(piece)
    if (status === 'ended') time = page = 0
    brokeAt = undefined
    if (!voice || again) callVoice(again)
    stopAll()
    wait()
  }

  function pause() {
    if (status !== 'playing' && status !== 'loading') return
    stopAll()
    tell('paused')
  }

  const goTo = (next: number) => {
    const goesOn = status === 'playing' || status === 'loading'
    stopAll()
    time = Math.max(0, Math.min(performance.seconds - 0.1, next))
    page = pageAt(performance, time)
    onTold?.(toldAt(performance, time))
    if (goesOn) wait()
    else if (status === 'ended') tell('paused')
  }

  return {
    play,
    pause,
    /** Goes to the beginning of a page the reader turned to. */
    goToPage: (next: number) =>
      goTo(performance.pages[Math.min(next, performance.pages.length - 2)]),
    /** Goes to a place of a page. */
    seek: (page: number, progress: number) => goTo(timeOf(performance, { page, progress })),
    /**
     * To the next of these places (-1: to the beginning of the one being told, or once there, to
     * the one before). Tells whether there was one.
     */
    skip: (step: 1 | -1, places: Omit<Told, 'second'>[]) => {
      const times = places.map(place => timeOf(performance, place))
      const here = times.findLastIndex(at => at <= time + 0.2)
      const next =
        step > 0
          ? times[here + 1]
          : time - (times[here] ?? 0) > BACK_AGAIN
            ? (times[here] ?? 0)
            : (times[here - 1] ?? 0)
      if (next === undefined) return false
      const before = page
      goTo(next)
      if (page !== before) onPage(page)
      return true
    },
    /** Where a second of the recording falls; nothing for a passage left out. */
    placeOf: (second: number) => placeOf(performance, second),
    setVolumes: (next: Volumes) => {
      volumes = next
      voice?.setVolume(LEVEL * volumes.voice)
      if (status === 'playing') playPieces()
    },
    /** A piece of the voice will not come: it matters if it is the one being waited for. */
    giveUp: (from: number, to: number, reason?: unknown) => {
      const awaited = nextWord() + 0.1
      if (awaited < from || awaited >= to) return
      // In the silence before its first word nothing says yet that it is waited for.
      if (status === 'loading' || (status === 'playing' && speaking === undefined)) fail(reason)
    },
    /**
     * Goes on with times better known: a page made since. What is already heard keeps its sounds,
     * at the same place of the same page.
     */
    update: (next: Performance) => {
      const shift = next.pages[page] - performance.pages[page]
      performance = next
      time += shift
      if (speaking !== undefined) speaking = stretchAt(time)
      voice?.renew?.()
      const free = new Set(next.pieces)
      for (const [before, one] of [...opened]) {
        const at = before.at + shift
        const same = [...free]
          .filter(({ sound }) => sound === before.sound)
          .sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0]
        opened.delete(before)
        if (!same || (one.playing && Math.abs(same.at - at) > 0.5)) one.player.close()
        else {
          free.delete(same)
          opened.set(same, one)
        }
      }
      onTold?.(toldAt(performance, time))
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
