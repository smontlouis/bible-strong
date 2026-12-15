import type { BibleAudioProgress, BibleAudioStatus } from '~features/bible-audio/types'

/** Share of a chapter that must be heard. */
export const MIN_HEARD = 0.8
/** A recording is counted in stretches of this many seconds, so a seek skips what it skips. */
export const HEARD_STRETCH_SECONDS = 5

type HeardChapter = { book: number; chapter: number }

/**
 * A chapter heard (ADR-0128): 80 % of its distinct stretches, or of its verses with the device's
 * voice, reached while the player plays. Speed and seeks change nothing: only what was reached
 * counts. Pure, for the tests; the journal watches the player with it.
 */
export const createAudioReadingTracker = (onHeard: (chapter: HeardChapter) => void) => {
  let key: string | null = null
  let units = new Set<number>()
  let done = false

  return (
    passage: HeardChapter | null,
    status: BibleAudioStatus,
    progress: BibleAudioProgress | null
  ) => {
    const nextKey = passage ? `${passage.book}-${passage.chapter}` : null
    if (nextKey !== key) {
      key = nextKey
      units = new Set()
      done = false
    }
    if (!passage || done || status !== 'playing' || !progress) return
    let total: number
    if (progress.kind === 'time') {
      if (!(progress.duration > 0)) return
      total = Math.ceil(progress.duration / HEARD_STRETCH_SECONDS)
      units.add(Math.floor(progress.position / HEARD_STRETCH_SECONDS))
    } else {
      if (!(progress.count > 0)) return
      total = progress.count
      units.add(progress.index)
    }
    if (units.size >= total * MIN_HEARD) {
      done = true
      onHeard(passage)
    }
  }
}
