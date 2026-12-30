import type { SoundPlayer, VoicePlayer } from './player'
import type { Recording, SoundFiles } from './score'

/**
 * A voice made as it is listened to (ADR-0138): a file per page, made the first time someone comes
 * to it. Before that its times are guessed, so the score is laid on the whole story from the start.
 */
export type PlannedPage = {
  /** With the silence before the next page. */
  seconds: number
  marks: Record<string, number>
  /** From the first word, once the page has turned, to the end of the last. */
  said: [start: number, end: number]
  hard?: [start: number, end: number][]
}
/** As the voice service answers. */
export type PageVoice = PlannedPage &
  SoundFiles & {
    /** When each word begins, in twentieths of a second from the one before. */
    words: number[]
  }
/** A story whose voice is made page by page. */
export type LiveVoice = { planned: PlannedPage[] }

/** The second each page begins at, once they follow each other. */
export const pageStarts = (pages: PlannedPage[]) => {
  let at = 0
  return pages.map(({ seconds }) => (at += seconds) - seconds)
}

/** The pages as one recording. */
export const joinPages = (pages: PlannedPage[]): Recording => {
  const starts = pageStarts(pages)
  const later = (page: number, [from, to]: [number, number]): [number, number] => [
    starts[page] + from,
    starts[page] + to,
  ]
  return {
    seconds: pages.reduce((sum, { seconds }) => sum + seconds, 0),
    marks: Object.fromEntries(
      pages.flatMap(({ marks }, page) =>
        Object.entries(marks).map(([name, second]) => [name, starts[page] + second])
      )
    ),
    pages: pages.map(({ said }, page) => later(page, said)),
    hard: pages.flatMap(({ hard = [] }, page) => hard.map(passage => later(page, passage))),
    joins: starts.slice(1),
  }
}

/** The seconds of the recording the words of each page begin at; none for a page not made yet. */
export const pageWords = (pages: (PlannedPage | PageVoice)[]) => {
  const starts = pageStarts(pages)
  return pages.map((page, index) => {
    let at = starts[index]
    return 'words' in page ? page.words.map(step => (at += step / 20)) : []
  })
}

/** Plays the pages one after the other, as a player of the whole. */
export const openPages = ({
  pages,
  open,
}: {
  /** As they are known now. */
  pages: () => (PlannedPage | PageVoice)[]
  open: (page: number, voice: PageVoice) => SoundPlayer
}): VoicePlayer => {
  const sounds = new Map<number, SoundPlayer>()
  let current = 0
  /** The page told next: another than the current one until it is played. */
  let awaited = 0
  let volume = 1
  const startOf = (page: number) => pageStarts(pages())[page]
  const place = (second: number) => {
    // A hair before the end of a page is the beginning of the next.
    const page = Math.max(
      0,
      pageStarts(pages()).findLastIndex(start => start <= second + 0.1)
    )
    return { page, from: Math.max(0, second - startOf(page)) }
  }
  const soundOf = (page: number) => {
    const known = sounds.get(page)
    const voice = pages()[page]
    if (known || !voice || !('file' in voice)) return known
    const sound = open(page, voice)
    sound.setVolume(volume)
    sounds.set(page, sound)
    return sound
  }
  /** Keeps the page being told and the next one. */
  const settle = (page: number) => {
    current = awaited = page
    for (const [other, sound] of [...sounds]) {
      if (other === page || other === page + 1) continue
      sound.close()
      sounds.delete(other)
    }
    soundOf(page + 1)
  }
  /** The next page comes after the one waited for, which has the network to itself. */
  const bring = () => {
    if (soundOf(awaited)?.ready()) soundOf(awaited + 1)
  }
  const seconds = () =>
    startOf(current) + Math.min(pages()[current].seconds, sounds.get(current)?.seconds() ?? 0)
  const ready = (second = seconds()) => {
    const { page, from } = place(second)
    awaited = page
    return soundOf(page)?.ready(from) ?? false
  }
  return {
    ready,
    missing: second => !ready(second),
    renew: bring,
    coming: () => {
      const sound = sounds.get(awaited)
      return !!sound && !sound.ready() && !sound.failed()
    },
    play: second => {
      // Without a place it goes on, over the end of a page too.
      const { page, from } = place(second ?? seconds() + 0.25)
      const goesOn = second === undefined && page === current
      if (page !== current) sounds.get(current)?.stop()
      const sound = soundOf(page)
      settle(page)
      sound?.play(goesOn ? undefined : from < 0.3 ? 0 : from)
    },
    stop: () => sounds.get(current)?.stop(),
    setVolume: next => {
      volume = next
      for (const sound of sounds.values()) sound.setVolume(next)
    },
    seconds,
    interrupted: () => sounds.get(current)?.interrupted() ?? false,
    failed: (second = seconds()) => sounds.get(place(second).page)?.failed() ?? false,
    close: () => {
      for (const sound of sounds.values()) sound.close()
      sounds.clear()
    },
  }
}
