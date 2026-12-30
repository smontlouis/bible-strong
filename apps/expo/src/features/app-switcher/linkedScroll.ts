/** What scrolls a text, measured from the top of what is scrolled. */
export type LinkedText = {
  /** How far it scrolls. */
  maxScroll: number
  /** Where the two texts stand level on the screen, from the top of what scrolls. */
  line: number
}

/** A place both texts hold, and where it stands in each of them: a verse, the chapter's end. */
export type SharedPlace = [first: number, second: number]

/** The line comes down from the first verse, and goes to the last one, over this many times its way. */
const LINE_TRAVEL = 2.5
/**
 * The line settles at a third of what the reader sees, where the eye reads: a small tile beside a
 * tall one shows what is read at the top of it, with a few verses before.
 */
export const LINKED_LINE_SHARE = 1 / 3

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** The places in the order of both texts: one that goes back in either is left out. */
const orderPlaces = (places: SharedPlace[]) => {
  const ordered: SharedPlace[] = []
  places.forEach((place, index) => {
    const isLast = index === places.length - 1
    // The chapter ends where it ends, whatever was read before it.
    while (isLast && ordered.length > 1 && isBefore(place, ordered[ordered.length - 1])) {
      ordered.pop()
    }
    const previous = ordered[ordered.length - 1]
    if (!previous || !isBefore(place, previous)) ordered.push(place)
  })
  return ordered
}

const isBefore = (place: SharedPlace, other: SharedPlace) =>
  place[0] <= other[0] || place[1] <= other[1]

/**
 * How far each text is scrolled when it shows each shared place. A place stands at the same height
 * in both, a third down the screen. At the ends of the chapter that height moves, little by
 * little, to the first verse as the unscrolled text shows it, and to the last one as the text
 * scrolled to its end does: the two texts open and end together, however long each one is.
 *
 * It depends on the place alone, not on which text is scrolled: taking over from the other text
 * moves nothing.
 */
const getScrolls = (places: SharedPlace[], texts: [LinkedText, LinkedText]) => {
  const ends = texts.map(({ maxScroll, line }, side) => {
    const start = places[0][side]
    const end = places[places.length - 1][side]
    // Where the last verse ends on the screen once the text is scrolled to its end
    const endLine = end - maxScroll
    return {
      start,
      end,
      endLine,
      opening: LINE_TRAVEL * Math.abs(line - start),
      closing: LINE_TRAVEL * Math.abs(line - endLine),
    }
  })
  // Too short for the line to settle: each text goes from one end to the other at its own pace.
  if (ends.some(({ start, end, opening, closing }) => end - start < opening + closing)) {
    return places.map(place =>
      ends.map(
        ({ start, end }, side) =>
          (clamp(place[side] - start, 0, end - start) / Math.max(1, end - start)) *
          texts[side].maxScroll
      )
    )
  }
  const reached = [0, 0]
  return places.map(place => {
    const opened = Math.min(
      ...ends.map(({ start, opening }, side) =>
        opening ? clamp((place[side] - start) / opening, 0, 1) : 1
      )
    )
    const closed =
      1 -
      Math.min(
        ...ends.map(({ end, closing }, side) =>
          closing ? clamp((end - place[side]) / closing, 0, 1) : 1
        )
      )
    return ends.map(({ start, endLine }, side) => {
      const { line, maxScroll } = texts[side]
      const height = line + (start - line) * (1 - opened) + (endLine - line) * closed
      reached[side] = Math.max(reached[side], clamp(place[side] - height, 0, maxScroll))
      return reached[side]
    })
  })
}

/**
 * Where to scroll the second text for the first one, scrolled this far. The places go in the order
 * of the text, from the start of its first verse to the end of its last one.
 */
export const getLinkedScroll = (
  scrollTop: number,
  places: SharedPlace[],
  texts: [LinkedText, LinkedText]
) => {
  const ordered = orderPlaces(places)
  if (ordered.length < 2) return null
  const scrolls = getScrolls(ordered, texts)
  if (scrollTop <= 0) return 0
  const next = scrolls.findIndex(([first]) => first >= scrollTop)
  if (next < 0) return texts[1].maxScroll
  if (next === 0) return scrolls[0][1]
  const [fromFirst, fromSecond] = scrolls[next - 1]
  const [toFirst, toSecond] = scrolls[next]
  return (
    fromSecond +
    ((scrollTop - fromFirst) / Math.max(1e-6, toFirst - fromFirst)) * (toSecond - fromSecond)
  )
}
