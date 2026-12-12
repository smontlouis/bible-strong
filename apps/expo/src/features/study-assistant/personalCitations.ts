/**
 * Strobi cites the reader's own notes and studies as `assistant-source/pN` links, the addresses
 * the service gave it for one question (ADR-0113 of the service). Their numbers hold for that
 * question only, so the app rewrites each one, as the answer arrives, into the address of the item
 * itself: the saved answer opens the right note on every device, with nothing stored beside it.
 * A number that no item of the question carries reads as its words.
 */
export type PersonalCitationRef = { id: string; key: string }

const SOURCE = 'https://bible-strong.app/assistant-source/'
const ITEM_PREFIX = `${SOURCE}personal/`
const NUMBERED = /\[([^\]]+)\]\(https:\/\/bible-strong\.app\/assistant-source\/(p\d+)\)/g
const ITEM = /\[([^\]]+)\]\(https:\/\/bible-strong\.app\/assistant-source\/personal\/[^)\s]+\)/g
const ITEM_KEY = /^(note|annotation|study|externalLink|highlight|bookmark):.+$/

export const personalItemLink = (key: string) => `${ITEM_PREFIX}${encodeURIComponent(key)}`

/** The user item a rewritten citation opens (`note:…`, `study:…`), if the link is one. */
export function personalItemKeyFromLink(href: string): string | undefined {
  if (!href.startsWith(ITEM_PREFIX)) return undefined
  const encoded = href.slice(ITEM_PREFIX.length)
  if (/[/?#]/.test(encoded)) return undefined
  try {
    const key = decodeURIComponent(encoded)
    return ITEM_KEY.test(key) ? key : undefined
  } catch {
    return undefined
  }
}

// A number the model wrote without a link, `(p8)`, `[p8]` or `(p2, p5)`: it means nothing to the
// reader.
const BARE = / ?[([]p\d+(?:\s*[,;]\s*p\d+)*[)\]](?!\()/g

/**
 * Points each `pN` citation at its item; one the question did not send keeps only its words, and
 * a bare number is dropped.
 */
export const resolvePersonalCitations = (text: string, refs: readonly PersonalCitationRef[]) =>
  text
    .replace(NUMBERED, (_, words: string, id: string) => {
      const ref = refs.find(item => item.id === id)
      return ref ? `[${words}](${personalItemLink(ref.key)})` : words
    })
    .replace(BARE, '')

/**
 * The words of every citation of the reader's own data, for the conversation's memory: the
 * service would drop these links anyway, and the next question numbers its items again.
 */
export const withoutPersonalCitations = (text: string) =>
  text.replace(NUMBERED, '$1').replace(ITEM, '$1')
