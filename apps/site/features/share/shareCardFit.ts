/** How a text read on a card is set: its size and the lines it may fill before it is cut. */
export type ShareCardTextFit = { fontSize: 52 | 46 | 38; lines: 4 | 5 | 6 }

// What a 900 pixel line of the reading face holds on average, at each size. The site cuts a
// text too long for the smallest size before it describes the card.
const FITS: readonly (ShareCardTextFit & { characters: number })[] = [
  { fontSize: 52, lines: 4, characters: 145 },
  { fontSize: 46, lines: 5, characters: 205 },
]
const SMALLEST: ShareCardTextFit = { fontSize: 38, lines: 6 }

/** A verse steps down in size as it gets longer and is never set smaller than 38 pixels. */
export const fitShareCardText = (text: string): ShareCardTextFit => {
  const { fontSize, lines } = FITS.find(fit => text.length <= fit.characters) ?? SMALLEST
  return { fontSize, lines }
}

// What a letter of the sans face takes at the weight of a title, as a share of its size.
const TITLE_LETTER = 0.62
const TITLE_LINE = 1.04

/** The lines a title fills when its words are set one after the other. */
const titleLines = (words: readonly string[], letters: number): number => {
  let lines = 1
  let filled = 0
  for (const { length } of words) {
    if (filled && filled + 1 + length > letters) {
      lines += 1
      filled = length
    } else filled += (filled ? 1 : 0) + length
  }
  return lines
}

/**
 * The size of the name beside a picture: on one line when it can be, its longest word always,
 * and small enough for the whole of a long title to leave the head and the lockup their place.
 */
export const fitEntityTitle = (
  title: string,
  { width, height }: { width: number; height: number }
): number => {
  const words = title.split(/\s+/u)
  const longest = Math.max(...words.map(word => word.length))
  const fit = (length: number) => Math.floor(width / (length * TITLE_LETTER))
  let size = Math.min(112, Math.max(fit(title.length), Math.min(fit(longest), 72)))
  const tall = () =>
    titleLines(words, Math.floor(width / (size * TITLE_LETTER))) * size * TITLE_LINE > height
  while (size > 40 && tall()) size -= 4
  return size
}
