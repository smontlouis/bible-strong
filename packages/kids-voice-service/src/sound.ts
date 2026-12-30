/**
 * The voice as it is received becomes a page of the story: longer silences after the sentences, no
 * silence nor stray sound around it, one level. The voice itself is never stretched: that sounds
 * like a robot. The same rules as the workshop's `pauses.py`, for a voice that nobody checks.
 */

import { loudnessOf } from './loudness'

/** A character of the text sent, and when it is said, in seconds. */
export type Letter = { text: string; start: number; end: number }
/** A voice, in samples from -1 to 1. */
export type Take = { samples: Float32Array; letters: Letter[] }
export type Calm = [start: number, end: number]

export const RATE = 48_000
/** Seconds of silence after each sign. */
const PAUSES = { page: 1.3, sentence: 0.8, comma: 0.42 }
/** Decibels under the loud words, and seconds: what counts as a silence of the voice. */
const QUIET = -30
const SHORTEST = 0.2
/** Seconds between a silence and its sign: the times are close, not exact. */
const NEAR = 0.35
const FADE = 0.02
/** Seconds from the beginning of a page to its first word: the page turns meanwhile. */
export const LEAD = 0.6
/** Kept of the take around its words. */
const EDGE = 0.08
/** The loudness of every page, in LUFS: that of the voices made ahead (`VOICE` in `build.py`). */
export const LOUDNESS = -16.2
/** No louder than this once brought to its level: an encoder goes a little over. */
const PEAK = 0.94

type Sign = keyof typeof PAUSES
const SIGNS: Sign[] = ['page', 'sentence', 'comma']

/** The level in decibels of every hundredth of a second. */
export const levelsOf = (samples: Float32Array) => {
  const size = RATE / 100
  return Array.from({ length: Math.floor(samples.length / size) }, (_, frame) => {
    let power = 0
    for (let at = frame * size; at < (frame + 1) * size; at += 1) power += samples[at] ** 2
    return 10 * Math.log10(power / size + 1e-9)
  })
}

const loudLevel = (levels: number[]) => {
  const sorted = [...levels].sort((a, b) => a - b)
  return sorted[Math.floor(0.95 * (sorted.length - 1))] ?? 0
}

/** Where the voice is silent between two words. */
export const calmsOf = (samples: Float32Array): Calm[] => {
  const levels = levelsOf(samples)
  const limit = loudLevel(levels) + QUIET
  const calms: Calm[] = []
  let since = -1
  levels.forEach((level, frame) => {
    if (level < limit) {
      if (since < 0) since = frame
    } else {
      if (since > 0 && frame - since >= SHORTEST * 100) calms.push([since / 100, frame / 100])
      since = -1
    }
  })
  return calms
}

const signOf = (between: string): Sign | undefined =>
  between.includes('\n')
    ? 'page'
    : /[.!?…]/.test(between)
      ? 'sentence'
      : /[,;:]/.test(between)
        ? 'comma'
        : undefined

/** What is said of the letters: a direction is there, with its brackets, and is not. */
const saidLetters = (letters: Letter[]) => {
  const text = letters.map(({ text }) => (text.length === 1 ? text : '\uFFFD')).join('')
  const said = text.replace(/\[[^\]]*\]/g, direction => '\0'.repeat(direction.length))
  const heard = [...said].flatMap((letter, index) => (/[\p{L}\p{N}]/u.test(letter) ? index : []))
  return { said, heard }
}

/** What a sign without a silence costs, against a silence put far from its sign. */
const SKIPPED: Record<Sign, number> = { page: 1.2, sentence: 0.7, comma: 0.25 }
const STRAY = 0.5

/**
 * The times come up to 0.8 second late. Each silence really there is matched, in order, with a sign
 * of the text; the letters between two silences follow the shift of both. Returns the silences that
 * match nothing after the last one that does: the voice sometimes adds a sound of its own at the end.
 */
export const realigned = (letters: Letter[], calms: Calm[]) => {
  const { said: text, heard } = saidLetters(letters)
  const signs = heard.slice(1).flatMap((after, index) => {
    const before = heard[index]
    const sign = signOf(text.slice(before + 1, after))
    return sign ? [{ before, after, sign }] : []
  })
  const skips = [0]
  for (const { sign } of signs) skips.push(skips[skips.length - 1] + SKIPPED[sign])
  type State = { sign: number; calm: number; shift: number; cost: number; from?: State }
  const first: State = { sign: -1, calm: -1, shift: 0, cost: 0 }
  const states = [first]
  signs.forEach(({ after }, sign) => {
    const found: State[] = []
    calms.forEach(([, end], calm) => {
      const shift = end - letters[after].start
      if (shift <= -1.1 || shift >= 0.6) return
      let best: State | undefined
      for (const from of states) {
        if (from !== first && from.calm >= calm) continue
        const cost =
          from.cost +
          Math.abs(shift - from.shift) +
          0.15 * Math.abs(shift) +
          skips[sign] -
          skips[from.sign + 1] +
          STRAY * (calm - from.calm - 1)
        if (!best || cost < best.cost) best = { sign, calm, shift, cost, from }
      }
      if (best) found.push(best)
    })
    states.push(...found)
  })
  const whole = (state: State) =>
    state.cost +
    skips[signs.length] -
    skips[state.sign + 1] +
    STRAY * (calms.length - state.calm - 1)
  const best = states.reduce((one, other) => (whole(other) < whole(one) ? other : one))

  const shifts: [index: number, shift: number][] = []
  for (let state: State | undefined = best; state && state !== first; state = state.from) {
    const { before, after } = signs[state.sign]
    const end = calms[state.calm][0] - letters[before].end
    shifts.unshift([before, Math.abs(end) < 1.1 ? end : 0], [after, state.shift])
  }
  shifts.unshift([0, 0])
  const shiftAt = (index: number) => {
    const next = shifts.findIndex(([at]) => at > index)
    if (next < 0) return shifts[shifts.length - 1][1]
    const [a, from] = shifts[next - 1]
    const [b, to] = shifts[next]
    return from + ((to - from) * (index - a)) / (b - a)
  }
  const starts = letters.map(({ start }, index) => Math.max(0, start + shiftAt(index)))
  // The letters that are not said make room for those that are.
  const said = new Set(heard)
  for (let index = starts.length - 2; index >= 0; index -= 1)
    if (!said.has(index)) starts[index] = Math.min(starts[index], starts[index + 1])
  let last = 0
  const moved = letters.map(({ text, end }, index) => {
    last = Math.max(last, starts[index])
    return { text, start: last, end: Math.max(last + 0.02, end + shiftAt(index)) }
  })
  return { letters: moved, stray: calms.slice(best.calm + 1) }
}

/** The silences that fall on a sign of the text, and the seconds each one lacks. */
export const additions = (letters: Letter[], calms: Calm[]) => {
  const { said, heard } = saidLetters(letters)
  const starts = heard.map(index => letters[index].start)
  return calms.flatMap(calm => {
    const middle = (calm[0] + calm[1]) / 2
    const after = starts.findIndex(start => start >= middle)
    const around = after < 0 ? heard.length : after
    const signs = new Set<Sign | undefined>()
    for (let one = Math.max(1, around - 3); one < Math.min(heard.length, around + 4); one += 1)
      if (starts[one - 1] - NEAR < middle && middle < starts[one] + NEAR)
        signs.add(signOf(said.slice(heard[one - 1] + 1, heard[one])))
    const sign = SIGNS.find(candidate => signs.has(candidate))
    const more = sign ? PAUSES[sign] - (calm[1] - calm[0]) : 0
    return more > 0.03 ? [{ calm, more }] : []
  })
}

/** The quietest moment of a silence, in samples. */
const quietest = (samples: Float32Array, begin: number, end: number) => {
  const size = Math.floor(0.03 * RATE)
  let power = 0
  let least = Infinity
  let best = begin
  for (let at = begin; at < end; at += 1) {
    power += samples[at] ** 2
    if (at - begin >= size) power -= samples[at - size] ** 2
    if (at - begin >= size - 1 && power < least) {
      least = power
      best = at - size + 1
    }
  }
  return best + Math.floor(size / 2)
}

const faded = (samples: Float32Array) => {
  const size = Math.min(Math.floor(FADE * RATE), samples.length >> 1)
  const made = samples.slice()
  for (let at = 0; at < size; at += 1) {
    made[at] *= (at / size) ** 2
    made[made.length - 1 - at] *= (at / size) ** 2
  }
  return made
}

/** Raises a voice. Where a cry would go over the highest level, the volume goes down for its few milliseconds. */
const raised = (samples: Float32Array, volume: number) => {
  const size = RATE / 1000
  const wanted = Array.from({ length: Math.ceil(samples.length / size) }, (_, block) => {
    let peak = 1e-6
    for (const sample of samples.subarray(block * size, (block + 1) * size))
      peak = Math.max(peak, Math.abs(sample))
    return Math.min(volume, PEAK / peak)
  })
  const around = (values: number[], at: number, reach: number) =>
    values.slice(Math.max(0, at - reach), at + reach + 1)
  const held = wanted.map((_, at) => Math.min(...around(wanted, at, 7)))
  const smooth = held.map((_, at) => {
    const near = around(held, at, 6)
    return near.reduce((total, one) => total + one, 0) / near.length
  })
  return samples.map((sample, at) => {
    const block = Math.floor(at / size)
    const next = smooth[block + 1] ?? smooth[block]
    return sample * (smooth[block] + ((next - smooth[block]) * (at % size)) / size)
  })
}

/**
 * The same voice is read louder or softer from one page to the next: each one is measured, and
 * brought to the loudness of them all. Holding its cries back makes it softer, so it is measured again.
 */
const levelled = (samples: Float32Array) => {
  let made = samples
  let missing = LOUDNESS - loudnessOf(samples)
  for (let tries = 0, gain = 0; tries < 4 && Math.abs(missing) > 0.2; tries += 1) {
    gain += missing
    made = raised(samples, 10 ** (gain / 20))
    missing = LOUDNESS - loudnessOf(made)
  }
  return made
}

/** A page of the story: from its first word to the silence before the next page. */
export const pageOf = ({ samples, letters: received }: Take): Take => {
  const calms = calmsOf(samples)
  const { letters, stray } = realigned(received, calms)
  const { heard } = saidLetters(letters)
  const levels = levelsOf(samples)
  const limit = loudLevel(levels) + QUIET
  const lastWord = letters[heard[heard.length - 1]].start
  const extra = stray.find(([start]) => start > lastWord)
  const first = Math.round((levels.findIndex(level => level >= limit) / 100) * RATE)
  const begin = Math.max(0, first - EDGE * RATE)
  const end = Math.min(
    samples.length / RATE,
    extra ? extra[0] + EDGE : levels.findLastIndex(level => level >= limit) / 100 + 0.01 + EDGE
  )

  const pieces: { from: number; to: number; at: number }[] = []
  let at = LEAD * RATE - (first - begin)
  let from = begin
  const inside = calms.filter(calm => calm[0] * RATE > first && calm[1] < end)
  for (const { calm, more } of additions(letters, inside)) {
    const cut = quietest(samples, Math.round(calm[0] * RATE), Math.round(calm[1] * RATE))
    pieces.push({ from, to: cut, at })
    at += cut - from + Math.round(more * RATE)
    from = cut
  }
  const last = Math.round(end * RATE)
  pieces.push({ from, to: last, at })
  const made = new Float32Array(at + last - from + Math.round((PAUSES.page - LEAD - EDGE) * RATE))
  for (const piece of pieces) made.set(faded(samples.subarray(piece.from, piece.to)), piece.at)

  const later = (seconds: number) => {
    const sample = Math.min(last, Math.max(first, seconds * RATE))
    const piece = pieces.findLast(one => one.from <= sample) ?? pieces[0]
    return (piece.at + sample - piece.from) / RATE
  }
  return {
    samples: levelled(made),
    letters: letters.map(({ text, start, end: stop }) => ({
      text,
      start: later(start),
      end: later(stop),
    })),
  }
}
