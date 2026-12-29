/**
 * What the workshop writes for a language whose voices are made as they are asked for (ADR-0138).
 * A page holds directions for the voice (`[calm]`) and marks for the sounds (`{whale}`), which are
 * not said.
 */
export type Script = {
  /** The voice at ElevenLabs, and the decibels that bring it to the level of the other ones. */
  voice: string
  gain: number
  stories: Record<string, StoryScript>
}
export type StoryScript = {
  pages: string[]
  /** The marks where the voice waits for a noise: they fall in a silence, never on a word. */
  waits: string[]
  /** The hard passages of each page, by its words: the first one, and the first one after. */
  hard?: [start: number, end: number][][]
}

const DIRECTIONS = /\[[a-zA-Z ,]+\] ?/g
const MARKS = /\{([a-z0-9-]+)\}/g

/** What the voice is given: its directions, without the marks. */
export const asked = (page: string) => page.replace(MARKS, '')

/** The words said, each with the marks set before it and after it. */
export const wordsOf = (page: string) =>
  page
    .replace(DIRECTIONS, '')
    .split(/\s+/)
    .filter(Boolean)
    .map(raw => {
      const [ahead] = /^(\{[a-z0-9-]+\})*/.exec(raw)!
      const names = (piece: string) => [...piece.matchAll(MARKS)].map(([, name]) => name)
      return {
        word: raw.replace(MARKS, ''),
        before: names(ahead),
        after: names(raw.slice(ahead.length)),
      }
    })
