import { getDefaultStore } from 'jotai/vanilla'
import { trackAnalyticsEvent } from '~helpers/analytics'
import type { AnalyticsEvents } from '~helpers/analyticsCore'
import {
  audioSpeedAtom,
  backgroundMusicStateAtom,
  bibleAudioMusicAtom,
  bibleAudioStateAtom,
} from './atoms'
import { SPEECH_CHOICE } from './audioCatalog'
import type { BibleAudioState } from './types'

type Listened = AnalyticsEvents['bible_audio_listened']
type End = Listened['end']

/** A stretch shorter than this is a tap, not a listen. */
const MIN_SECONDS = 2
/** A long stretch is cut so that a killed app loses at most this much. */
export const CHECKPOINT_MS = 10 * 60 * 1000

type Segment = {
  key: string
  startedAt: number
  resumed: boolean
  base: Omit<Listened, 'seconds' | 'resumed' | 'end'>
}

const keyOf = (state: BibleAudioState) => {
  const { passage } = state
  if (!passage) return null
  const recording = state.source === 'speech' ? SPEECH_CHOICE : (state.recordingId ?? SPEECH_CHOICE)
  return `${recording}|${passage.version}|${passage.book.Numero}|${passage.chapter}`
}

/**
 * The time heard, by recording (ADR-0117, ADR-0123): the publishers who lend their recordings ask
 * how much they are listened to. A stretch runs from a start to a pause, a chapter change or a
 * stop; a chapter heard is a stretch that is not `resumed`.
 */
export const createListeningTracker = ({
  now,
  track,
  extras,
}: {
  now: () => number
  track: (parameters: Listened) => void
  extras: () => { music: boolean; speed?: number }
}) => {
  let open: Segment | null = null
  let lastClosed: { key: string; end: End } | null = null

  const close = (end: End) => {
    if (!open) return
    const seconds = Math.round((now() - open.startedAt) / 1000)
    // A tap too short to count does not make the next stretch a resumed one.
    if (seconds >= MIN_SECONDS) {
      track({ ...open.base, seconds, resumed: open.resumed, end })
      lastClosed = { key: open.key, end }
    }
    open = null
  }

  const start = (state: BibleAudioState, key: string) => {
    const passage = state.passage!
    const resumed =
      lastClosed?.key === key && (lastClosed.end === 'pause' || lastClosed.end === 'checkpoint')
    open = {
      key,
      startedAt: now(),
      resumed,
      base: {
        recording: key.split('|')[0],
        engine: state.source,
        version: passage.version,
        book: passage.book.Numero,
        chapter: passage.chapter,
        ...extras(),
      },
    }
  }

  return {
    update: (state: BibleAudioState) => {
      const key = keyOf(state)
      if (open && key !== open.key) {
        const sameRecording = !!key && key.split('|')[0] === open.base.recording
        close(sameRecording ? 'chapter' : 'switch')
      }
      if (open && state.status !== 'playing' && state.status !== 'loading') {
        close(
          state.status === 'paused'
            ? 'pause'
            : state.status === 'ended'
              ? 'end'
              : state.status === 'error'
                ? 'error'
                : 'stop'
        )
      }
      if (!open && key && state.status === 'playing') start(state, key)
    },
    /** Cuts a stretch that has run too long, and goes on with the next. */
    checkpoint: (state: BibleAudioState) => {
      if (!open || now() - open.startedAt < CHECKPOINT_MS) return
      const key = open.key
      close('checkpoint')
      if (state.status === 'playing' && keyOf(state) === key) start(state, key)
    },
  }
}

type MusicState = 'off' | 'playing' | 'paused'

/** The background music heard, alone or under the voice, from a start to a pause. */
export const createMusicTracker = ({
  now,
  track,
}: {
  now: () => number
  track: (parameters: AnalyticsEvents['background_music_listened']) => void
}) => {
  let open: { startedAt: number; music: string; withVoice: boolean } | null = null
  return (state: MusicState, music: string | null, voicePlaying: boolean) => {
    if (open && (state !== 'playing' || music !== open.music)) {
      const seconds = Math.round((now() - open.startedAt) / 1000)
      if (seconds >= MIN_SECONDS) track({ music: open.music, seconds, with_voice: open.withVoice })
      open = null
    }
    if (open && voicePlaying) open.withVoice = true
    if (!open && state === 'playing' && music)
      open = { startedAt: now(), music, withVoice: voicePlaying }
  }
}

const store = getDefaultStore()
let watching = false

/** Follows the player's state for the whole life of the app, once. */
export const watchBibleAudioListening = () => {
  if (watching) return
  watching = true
  const listening = createListeningTracker({
    now: Date.now,
    track: parameters => void trackAnalyticsEvent('bible_audio_listened', parameters),
    extras: () => {
      const speed = store.get(audioSpeedAtom)
      return {
        music: store.get(backgroundMusicStateAtom) === 'playing',
        speed: typeof speed === 'number' ? speed : undefined,
      }
    },
  })
  const music = createMusicTracker({
    now: Date.now,
    track: parameters => void trackAnalyticsEvent('background_music_listened', parameters),
  })
  const musicId = () => {
    const choice = store.get(bibleAudioMusicAtom)
    return choice && typeof choice === 'object' && 'id' in choice ? choice.id : null
  }
  const updateMusic = () =>
    music(
      store.get(backgroundMusicStateAtom),
      musicId(),
      store.get(bibleAudioStateAtom).status === 'playing'
    )
  store.sub(bibleAudioStateAtom, () => {
    listening.update(store.get(bibleAudioStateAtom))
    updateMusic()
  })
  store.sub(backgroundMusicStateAtom, updateMusic)
  store.sub(bibleAudioMusicAtom, updateMusic)
  setInterval(() => listening.checkpoint(store.get(bibleAudioStateAtom)), 60 * 1000)
}
