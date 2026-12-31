/**
 * A story told aloud (ADR-0137): one recording of the voice, and a score that says which music,
 * place and noises go with it. The score only names marks (« the whale »); each voice says when it
 * comes to them, so the same score serves every language and voice. Nothing is mixed beforehand:
 * the sounds are started as the voice reaches them.
 */

/** Under the words from one mark to another; `db` is louder or softer than its usual level. */
export type Layer = { sound: string; from: string; to: string; db?: number }
/** At a mark. `wait`: the seconds the voice keeps silent for it; without a sound, only that. */
export type Noise = {
  sound?: string
  at: string
  wait?: number
  db?: number
  /** The voice waits for the music itself, which rises instead of making room. */
  music?: boolean
}
export type Score = {
  /** Seconds before the first word and after the last. */
  lead: number
  tail: number
  music: Layer[]
  places: Layer[]
  noises: Noise[]
}

/** What is said, and when: every time is in seconds of the recording. */
export type Recording = {
  seconds: number
  marks: Record<string, number>
  /** From the first word of each page to the end of its last. */
  pages: [start: number, end: number][]
  /** The hard sentences, left out with those of the page. */
  hard?: [start: number, end: number][]
  /** Where a file ends and the next begins, when it is made of several. */
  joins?: number[]
}

/** A voice made ahead, in one file. */
export type Voice = Recording & SoundFiles

/** Its file on the media host, and the same under half its weight, for a slow connection. */
export type SoundFiles = {
  file: [hash: string, bytes: number]
  light?: [hash: string, bytes: number]
}
/** A sound, how long it lasts, and its usual level in decibels. */
export type Sound = SoundFiles & { seconds: number; db: number }
export type Sounds = Record<string, Sound>

/** A volume that changes in straight lines between points [seconds, volume]. */
export type Curve = [seconds: number, volume: number][]

/** A stretch of a sound: from second `from` of its file, heard from `at` for `seconds`. */
export type Piece = {
  sound: string
  at: number
  from: number
  seconds: number
  /** Multiplied together. */
  volumes: Curve[]
}
/** A stretch of the voice between two silences the score asks for. */
export type Speech = { at: number; from: number; to: number }

export type Performance = {
  seconds: number
  speech: Speech[]
  pieces: Piece[]
  /** When each page opens; the one after the last closes the story. */
  pages: number[]
}

const decibels = (value: number) => 10 ** (value / 20)

/** A page turns a little before its first word. */
const PAGE_AHEAD = 0.6
/** Two passes of a sound shorter than its stretch overlap, to hide the seam. */
const OVERLAP = 3
const FADES = { music: { up: 2, down: 3 }, places: { up: 2.5, down: 3 } } as const
const UNDER_VOICE = decibels(-5)
const UNDER_NOISE = decibels(-12)

export const volumeAt = (curve: Curve, seconds: number) => {
  const next = curve.findIndex(([at]) => at > seconds)
  if (next === 0) return curve[0][1]
  if (next < 0) return curve[curve.length - 1][1]
  const [t0, v0] = curve[next - 1]
  const [t1, v1] = curve[next]
  return v0 + ((v1 - v0) * (seconds - t0)) / (t1 - t0)
}

export const pieceVolume = (piece: Piece, seconds: number) =>
  piece.volumes.reduce((volume, curve) => volume * volumeAt(curve, seconds), 1)

/** The page shown at a time of the story: from 0, and the number of pages once it is over. */
export const pageAt = ({ pages }: Performance, seconds: number) =>
  Math.max(
    0,
    pages.findLastIndex(start => start <= seconds)
  )

/** Where the voice is: the page, how much of it has passed, and the second of its recording. */
export type Told = { page: number; progress: number; second: number }

export const toldAt = (performance: Performance, seconds: number): Told => {
  const { pages, speech } = performance
  const page = pageAt(performance, seconds)
  const start = pages[page]
  const length = (pages[page + 1] ?? start) - start
  // While it waits, it is where it stopped.
  const stretch = speech.findLast(({ at }) => at <= seconds)
  return {
    page,
    progress: length > 0 ? Math.min(1, (seconds - start) / length) : 1,
    second: stretch ? Math.min(stretch.to, stretch.from + seconds - stretch.at) : -1,
  }
}

/** Where a second of the recording is heard; nothing for a passage left out. */
export const placeOf = (performance: Performance, second: number): Told | undefined => {
  const stretch = performance.speech.find(({ from, to }) => second >= from && second <= to)
  return stretch && toldAt(performance, stretch.at + second - stretch.from)
}

/** The second of the story a place of a page is heard at. */
export const timeOf = ({ pages }: Performance, { page, progress }: Omit<Told, 'second'>) =>
  pages[page] + progress * (pages[page + 1] - pages[page])

/** The marks every score has without its text naming them. */
const fixedMark = (mark: string) => {
  const [, last, page] = /^(end-)?page-(\d+)$/.exec(mark) ?? []
  return page ? { page: Number(page) - 1, isEnd: !!last } : undefined
}

/** The calm before a page: a voice that stops there cuts no word. */
const calmBefore = ({ pages, joins }: Recording, page: number) => {
  if (joins) return joins[page - 1]
  const [start] = pages[page]
  // The last word of a page is at times said to end after the next one begins.
  return Math.min(start, (pages[page - 1][1] + start) / 2)
}

/** The second of the recording a noise is heard at. */
const secondOf = (voice: Recording, mark: string) => {
  if (mark === 'start') return 0
  if (mark === 'end') return voice.seconds
  const fixed = fixedMark(mark)
  if (!fixed) return voice.marks[mark]
  const next = fixed.isEnd ? fixed.page + 1 : fixed.page
  if (next === 0) return 0
  return next < voice.pages.length ? calmBefore(voice, next) : voice.seconds
}

type Rest = { from: number; to: number; wait: number; music?: boolean }

/** Lays a score on a voice: when everything is heard, the silences of the voice included. */
export const perform = (
  score: Score,
  voice: Recording,
  sounds: Sounds,
  { withoutHard = false } = {}
): Performance => {
  const cuts = withoutHard ? (voice.hard ?? []) : []
  const isCut = (at: number) => cuts.some(([start, end]) => at > start && at < end)
  const noises = score.noises
    .map(noise => ({ ...noise, second: secondOf(voice, noise.at) }))
    .filter(({ second }) => !isCut(second))
  const rests: Rest[] = [
    ...noises
      .filter(({ wait }) => wait)
      .map(({ second, wait = 0, music }) => ({ from: second, to: second, wait, music })),
    ...cuts.map(([from, to]) => ({ from, to, wait: 0 })),
    ...(voice.joins ?? []).map(at => ({ from: at, to: at, wait: 0 })),
  ].sort((a, b) => a.from - b.from)

  const speech: Speech[] = []
  const silences: { at: number; wait: number; music?: boolean }[] = []
  let at = score.lead
  let from = 0
  for (const rest of rests) {
    speech.push({ at, from, to: rest.from })
    at += rest.from - from
    if (rest.wait) silences.push({ at, wait: rest.wait, music: rest.music })
    at += rest.wait
    from = rest.to
  }
  speech.push({ at, from, to: voice.seconds })
  const spoken = at + voice.seconds - from
  const seconds = spoken + score.tail

  /** What falls where the voice rests is heard before it rests. */
  const heard = (second: number) => {
    const stretch = speech.find(({ to }) => second <= to) ?? speech[speech.length - 1]
    return stretch.at + Math.max(0, second - stretch.from)
  }
  const pageStart = (page: number) => heard(voice.pages[page][0]) - PAGE_AHEAD
  const moment = (mark: string) => {
    if (mark === 'start') return 0
    if (mark === 'end') return seconds
    const fixed = fixedMark(mark)
    if (!fixed) return heard(voice.marks[mark])
    return fixed.isEnd ? heard(voice.pages[fixed.page][1]) : pageStart(fixed.page)
  }

  const room: Curve = [
    [0, 1],
    [Math.max(0.1, score.lead - 0.6), 1],
    [score.lead, UNDER_VOICE],
    ...silences.flatMap(({ at, wait, music }): Curve => {
      const during = music ? 1 : UNDER_NOISE
      return [
        [at - 0.35, UNDER_VOICE],
        [at, during],
        [music ? at + wait - 1 : at + wait + 0.3, during],
        [music ? at + wait : at + wait + 1.8, UNDER_VOICE],
      ]
    }),
    [spoken, UNDER_VOICE],
    [spoken + 1, 1],
  ]
  room.sort(([a], [b]) => a - b)

  /** A sound that comes back goes on from where it stopped. */
  const layer = (layers: Layer[], { up, down }: { up: number; down: number }, extra: Curve[]) => {
    const played: Record<string, number> = {}
    return layers.flatMap(({ sound, from: first, to: last, db = 0 }): Piece[] => {
      const start = moment(first)
      const stop = Math.max(start + up, moment(last))
      const end = stop + down
      const level = decibels(sounds[sound].db + db)
      const swell: Curve = [
        [start, 0],
        [start + up, level],
        [stop, level],
        [end, 0],
      ]
      const pieces: Piece[] = []
      let reading = played[sound] ?? 0
      for (let time = start; time < end; ) {
        const length = Math.min(sounds[sound].seconds - reading, end - time)
        const isLast = time + length >= end - 0.01
        const seam: Curve = [
          [time, time === start ? 1 : 0],
          [time + OVERLAP, 1],
          ...(length > 2 * OVERLAP ? ([[time + length - OVERLAP, 1]] as Curve) : []),
          [time + length + 0.01, isLast ? 1 : 0],
        ]
        pieces.push({
          sound,
          at: time,
          from: reading,
          seconds: length,
          volumes: [swell, seam, ...extra],
        })
        reading += length
        time += length
        if (!isLast) {
          time -= OVERLAP
          reading = 0
        }
      }
      played[sound] = Math.max(0, Math.min(reading, sounds[sound].seconds - 2 * OVERLAP))
      return pieces
    })
  }

  return {
    seconds,
    speech: speech.filter(({ from, to }) => to > from),
    pages: [0, ...voice.pages.slice(1).map((_, index) => pageStart(index + 1)), seconds],
    pieces: [
      ...layer(score.music, FADES.music, [room]),
      ...layer(score.places, FADES.places, []),
      ...noises.flatMap(({ sound, second, db = 0 }): Piece[] =>
        sound
          ? [
              {
                sound,
                at: heard(second),
                from: 0,
                seconds: sounds[sound].seconds,
                volumes: [[[0, decibels(sounds[sound].db + db)]]],
              },
            ]
          : []
      ),
    ],
  }
}
