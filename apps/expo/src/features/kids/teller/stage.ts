/** The height of a line of her sentence, in letters' heights. */
export const LINE = 1.42

/** Where the picture lies: over the whole width with her under it, or beside her. */
export type ScenePlace = {
  left: number
  width: number
  height: number
  /** The edge that melts, and by how much. */
  melts: 'foot' | 'side'
  melt: number
}

export type Box = { width: number; height: number }

/**
 * Where everything stands when she tells the story from the front of the page. Held upright, the
 * picture is above her and her sentence under her; in landscape she is on the left of the picture,
 * her sentence over its foot.
 */
export const tellerStage = (
  { width, height }: Box,
  {
    bottom,
    right,
    under,
    player,
  }: {
    /** What the device keeps at the foot of the page, and at its right. */
    bottom: number
    right: number
    /** Where the player stands on a page held upright, and its height. */
    under: number
    player: number
  }
) => {
  if (width <= height) {
    const letters = Math.max(22, Math.min(40, width * 0.069))
    const said = Math.round(letters * LINE * (width > 600 ? 2 : 3) + 46)
    const size = Math.round(Math.min(width * 0.9, height * 0.42, 480))
    const foot = said + Math.max(bottom, 12)
    return {
      her: { left: Math.round((width - size) / 2), top: height - foot + 14 - size, size },
      /** The paper her sentence is on, and how far it rises to make room for the player. */
      paper: { left: 0, width, top: height - foot, height: foot, floats: false },
      rise: player + under - (foot - said),
      said,
      letters,
      scene: { left: 0, width, height: width, melts: 'foot', melt: width * 0.34 } as ScenePlace,
      bar: { left: 10, width: width - 20, bottom: under },
    }
  }
  const letters = Math.max(18, Math.min(40, height * 0.042))
  const said = Math.round(letters * LINE * 2 + (height < 560 ? 26 : 46))
  const size = Math.round(Math.min(height * 0.8, width * 0.52))
  const left = Math.round(-size * 0.11)
  const picture = Math.round(Math.min(width - size * 0.62, height * 1.08))
  const margin = height < 560 ? 12 : 24
  const foot = Math.max(margin, bottom)
  const paper = {
    left: Math.round(left + size * 0.85),
    width: Math.round(width - left - size * 0.85 - margin - right),
    top: height - foot - said,
    height: said,
    floats: true,
  }
  return {
    her: { left, top: height + 8 - size, size },
    paper,
    rise: player,
    said,
    letters,
    scene: {
      left: width - picture,
      width: picture,
      height: Math.max(picture, height),
      melts: 'side',
      melt: picture * 0.2,
    } as ScenePlace,
    bar: { left: paper.left, width: paper.width, bottom: foot },
  }
}

export type TellerStage = ReturnType<typeof tellerStage>
