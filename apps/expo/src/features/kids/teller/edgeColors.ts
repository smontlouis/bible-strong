/** Turns a thumbhash into the colour of its places, from 0 to 1. Without transparency: a painting has none. */
const colorsOf = (thumbhash: string) => {
  const hash = Uint8Array.from(globalThis.atob(thumbhash), letter => letter.charCodeAt(0))
  const head = hash[0] | (hash[1] << 8) | (hash[2] << 16)
  const more = hash[3] | (hash[4] << 8)
  const across = Math.max(3, more >> 15 ? 7 : more & 7)
  const down = Math.max(3, more >> 15 ? more & 7 : 7)
  let read = 0
  /** The waves of a channel: how many across, how many down, how strong. */
  const channel = (mean: number, nx: number, ny: number, scale: number) => {
    const waves: [x: number, y: number, strength: number][] = []
    for (let y = 0; y < ny; y++)
      for (let x = y ? 0 : 1; x * ny < nx * (ny - y); x++) {
        const four = (hash[5 + (read >> 1)] >> ((read & 1) << 2)) & 15
        read++
        waves.push([x, y, (four / 7.5 - 1) * scale])
      }
    return (atX: number, atY: number) =>
      waves.reduce(
        (sum, [x, y, strength]) =>
          sum + strength * Math.cos(Math.PI * atX * x) * Math.cos(Math.PI * atY * y) * 2,
        mean
      )
  }
  const light = channel((head & 63) / 63, across, down, ((head >> 18) & 31) / 31)
  const yellow = channel(((head >> 6) & 63) / 31.5 - 1, 3, 3, (((more >> 3) & 63) / 63) * 1.25)
  const red = channel(((head >> 12) & 63) / 31.5 - 1, 3, 3, (((more >> 9) & 63) / 63) * 1.25)
  return (x: number, y: number) => {
    const [l, p, q] = [light(x, y), yellow(x, y), red(x, y)]
    const blue = l - (2 / 3) * p
    const r = (3 * l - blue + q) / 2
    return [r, r - q, blue].map(value => Math.max(0, Math.min(1, value)) * 255)
  }
}

/**
 * What the left edge of a painting is made of, above then below: two colours, which no longer
 * tell what is painted there.
 */
export const edgeColors = (thumbhash: string): [above: string, below: string] => {
  const color = colorsOf(thumbhash)
  const mean = (places: number[]) => {
    const all = places.map(y => color(0.06, y))
    const [r, g, b] = [0, 1, 2].map(index =>
      Math.round(all.reduce((sum, one) => sum + one[index], 0) / all.length)
    )
    return `rgb(${r}, ${g}, ${b})`
  }
  return [mean([0.05, 0.15, 0.25, 0.35, 0.45]), mean([0.55, 0.65, 0.75, 0.85, 0.95])]
}
