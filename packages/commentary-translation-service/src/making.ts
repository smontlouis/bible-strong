import type { Language, Request } from './claude'
import { isOutOfSize, partsOfSection, restored, type Piece } from './pieces'

/** What one request carries: long enough for the words to have a context, short enough to be quick. */
const LETTERS = 3_000
/** How many requests a section has under way at once: a Worker opens six connections. */
const AT_ONCE = 5
/** How many times a piece whose marks came back wrong is asked for. */
const ASKS = 3
/** What is told of the text that comes just before. */
const BEFORE = 300

/** What failed, for a section, since it may have been paid for. */
export type Tries = { day: string; today: number; at: number }
const TRIES_A_DAY = 3
/** The model is left alone after a failure, however many readers ask. */
const REST = 60_000

const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10)

/** What stands in the way of another try, if anything. */
export const refusal = (tries: Tries | undefined, now: number) => {
  if (!tries) return undefined
  if (tries.day === dayOf(now) && tries.today >= TRIES_A_DAY) return 'limit'
  return now - tries.at < REST ? 'failed' : undefined
}

export type Translated = { content: string; model: string }
export type Progress = { done: number; total: number }
/** `limit`: not before tomorrow. `failed`: it rests before the next try. */
export type Made = Translated | 'limit' | 'failed'

type Batch = { pieces: Piece[]; before: string }

/** What a section is asked for in: its pieces gathered, whose letters are about `LETTERS`. */
const batchesOf = (pieces: Piece[]) => {
  const batches: Batch[] = []
  let letters = Infinity
  let said = ''
  for (const piece of pieces) {
    if (letters + piece.text.length > LETTERS) {
      batches.push({ pieces: [], before: said.slice(-BEFORE) })
      letters = 0
    }
    batches[batches.length - 1].pieces.push(piece)
    letters += piece.text.length
    said = `${said} ${piece.text.replace(/<\/?x\d+\/?>/gu, '')}`.slice(-BEFORE)
  }
  return batches
}

export type Making = {
  content: string
  source: Language
  target: Language
  work: string
  model: string
  translate: (request: Request) => Promise<{ texts: (string | undefined)[] }>
  /** Counts letters before they are paid for; refuses beyond those of the day. */
  allow: (letters: number) => Promise<boolean>
  tries: { get: () => Promise<Tries | undefined>; put: (tries: Tries) => Promise<unknown> }
  /** The batches translated already: a section stopped in its middle is not paid for twice. */
  batches: {
    get: (index: number) => Promise<string[] | undefined>
    put: (index: number, texts: string[]) => Promise<unknown>
  }
  onProgress?: (progress: Progress) => void
  now?: () => number
}

class Spent extends Error {}

/** Translates a section, from what is kept of it. */
export const translateSection = async ({
  content,
  source,
  target,
  work,
  model,
  translate,
  allow,
  tries,
  batches: kept,
  onProgress,
  now = Date.now,
}: Making): Promise<Made> => {
  const parts = partsOfSection(content)
  const batches = batchesOf(parts.filter(part => typeof part !== 'string'))
  const done: (string[] | undefined)[] = await Promise.all(
    batches.map((_, index) => kept.get(index))
  )
  const progress = () => onProgress?.({ done: done.filter(Boolean).length, total: batches.length })
  progress()

  const before = await tries.get()
  const refused = done.every(Boolean) ? undefined : refusal(before, now())
  if (refused) return refused

  const translateBatch = async ({ pieces, before: context }: Batch) => {
    const html: (string | undefined)[] = pieces.map(() => undefined)
    for (let ask = 0; ask < ASKS; ask += 1) {
      const missing = pieces.flatMap((_, index) => (html[index] === undefined ? [index] : []))
      if (!missing.length) break
      const texts = missing.map(index => pieces[index].text)
      if (!(await allow(texts.join('').length))) throw new Spent()
      const answer = await translate({ source, target, work, before: context, texts })
      // One that has not its size may be that of its neighbour: then none of them is trusted.
      const shifted = missing.some((index, at) => {
        const said = answer.texts[at]
        return said === undefined || isOutOfSize(pieces[index], said)
      })
      if (shifted) continue
      missing.forEach((index, at) => {
        html[index] = restored(pieces[index], answer.texts[at] ?? '')
      })
    }
    if (html.some(one => one === undefined)) throw new Error('The marks of a text came back wrong')
    return html as string[]
  }

  // Each of these takes the next batch as soon as it is free; the first failure stops them all.
  let next = 0
  let failure: { error: unknown } | undefined
  const worker = async () => {
    while (!failure && next < batches.length) {
      const index = next
      next += 1
      if (done[index]) continue
      try {
        const html = await translateBatch(batches[index])
        await kept.put(index, html)
        done[index] = html
        progress()
      } catch (error) {
        failure ??= { error }
      }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker))
  if (failure) {
    if (failure.error instanceof Spent) return 'limit'
    const today = before?.day === dayOf(now()) ? before.today : 0
    await tries.put({ day: dayOf(now()), today: today + 1, at: now() })
    throw failure.error
  }

  const html = done.flat()
  let at = 0
  return {
    model,
    content: parts.map(part => (typeof part === 'string' ? part : html[at++])).join(''),
  }
}
