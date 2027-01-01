import {
  getGapShare,
  getLinkedScroll,
  getPressedVerseScroll,
  LINKED_LINE_SHARE,
  type LinkedText,
  type SharedPlace,
} from '../linkedScroll'

const SCREEN = 900
const HEADER = 60
const PADDING = 300
const line = HEADER + (SCREEN - HEADER) * LINKED_LINE_SHARE

/** A chapter in two texts, given the height of each of its verses in both. */
const link = (heights: [number, number][]) => {
  const top: [number, number] = [HEADER + 40, HEADER + 40]
  const places: SharedPlace[] = [[...top]]
  for (const [first, second] of heights) {
    top[0] += first
    top[1] += second
    places.push([...top])
  }
  const texts = top.map(end => ({ maxScroll: Math.max(0, end + PADDING - SCREEN), line })) as [
    LinkedText,
    LinkedText,
  ]
  const back = places.map(([first, second]): SharedPlace => [second, first])
  return {
    places,
    texts,
    follow: (scrollTop: number) => getLinkedScroll(scrollTop, places, texts)!,
    followBack: (scrollTop: number) => getLinkedScroll(scrollTop, back, [texts[1], texts[0]])!,
  }
}

const psalm = link(
  Array.from({ length: 176 }, (_, index) => [40 + (index % 3) * 5, 110 + (index % 7)])
)

describe('getLinkedScroll', () => {
  it('shows a verse at the same height in both texts, a third down the screen', () => {
    for (const verse of [30, 70, 120, 150]) {
      const [first, second] = psalm.places[verse]
      expect(psalm.follow(first - line)).toBeCloseTo(second - line, 0)
    }
  })

  it('opens and ends the chapter in both texts together', () => {
    const [plain, interlinear] = psalm.texts
    expect(psalm.follow(0)).toBe(0)
    expect(psalm.follow(plain.maxScroll)).toBeCloseTo(interlinear.maxScroll)
    expect(psalm.followBack(interlinear.maxScroll)).toBeCloseTo(plain.maxScroll)
  })

  it('never goes back, and holds still when the other text takes over', () => {
    let former = -1
    for (let scrollTop = 0; scrollTop <= psalm.texts[0].maxScroll; scrollTop += 7) {
      const followed = psalm.follow(scrollTop)
      expect(followed).toBeGreaterThanOrEqual(former)
      expect(Math.abs(psalm.followBack(followed) - scrollTop)).toBeLessThan(1)
      former = followed
    }
  })

  it('brings a short chapter to its end in both texts', () => {
    const short = link(Array.from({ length: 12 }, () => [70, 200]))
    expect(short.follow(0)).toBe(0)
    expect(short.follow(short.texts[0].maxScroll)).toBeCloseTo(short.texts[1].maxScroll)
    expect(
      link([
        [40, 900],
        [40, 900],
      ]).follow(0)
    ).toBe(0)
  })

  it('ends together where the last verses stand in another chapter of one text', () => {
    const { places, texts } = psalm
    const shared = [...places.slice(0, 120), places[places.length - 1]]
    expect(getLinkedScroll(texts[0].maxScroll, shared, texts)).toBeCloseTo(texts[1].maxScroll)
  })
})

describe('getPressedVerseScroll', () => {
  const tile = { top: 60, bottom: 1060 }
  const pressed = { ...tile, scrollTop: 5000, verse: { start: 5560, end: 5600 } }
  const linked = { ...tile, maxScroll: 40000, verse: { start: 20000, end: 20200 } }

  it('brings the verse as far down its tile as where it was pressed', () => {
    expect(getPressedVerseScroll(pressed, linked)).toBe(20000 - 560)
    expect(getPressedVerseScroll(pressed, { ...linked, bottom: 560 })).toBe(20000 - 310)
  })

  it('shows the whole verse, or its start when the tile is too small', () => {
    const low = { ...pressed, verse: { start: 6040, end: 6100 } }
    expect(getPressedVerseScroll(low, linked)).toBe(20000 - (1060 - 200 - 16))
    const high = { ...pressed, verse: { start: 4900, end: 5100 } }
    expect(getPressedVerseScroll(high, linked)).toBe(20000 - 76)
    expect(getPressedVerseScroll(low, { ...linked, bottom: 200 })).toBe(20000 - 76)
  })

  it('stays within the text', () => {
    expect(getPressedVerseScroll(pressed, { ...linked, verse: { start: 100, end: 300 } })).toBe(0)
    expect(getPressedVerseScroll(pressed, { ...linked, maxScroll: 19000 })).toBe(19000)
  })

  it('goes back to the common line little by little', () => {
    const text = { ...tile, maxScroll: 10000 }
    expect(getGapShare(5000, 5000, text)).toBe(1)
    expect(getGapShare(5000, 4250, text)).toBe(0.5)
    expect(getGapShare(5000, 9000, text)).toBe(0)
  })

  it('leaves no gap at the start and the end of the chapter', () => {
    const text = { ...tile, maxScroll: 10000 }
    expect(getGapShare(9800, 9900, text)).toBe(0.5)
    expect(getGapShare(9800, 10000, text)).toBe(0)
    expect(getGapShare(200, 0, text)).toBe(0)
  })
})
