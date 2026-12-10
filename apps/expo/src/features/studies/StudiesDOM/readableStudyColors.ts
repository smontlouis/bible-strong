// Colors the reader picks for a Study (font color, highlight) are stored as picked, whatever
// the theme. On a dark theme the editor shows a readable stand-in when the stored color would
// not stand out from the ground: a highlight is darkened until the theme text reads on it, a
// font color is lightened until it reads on the page or on its highlight. The hue is kept, and
// a color that already reads is shown unchanged.

type Rgb = { r: number; g: number; b: number }

// WCAG AA for body text: below it, a color is replaced.
export const MIN_STUDY_TEXT_CONTRAST = 4.5
// A replaced font color goes up to WCAG AAA, so that it reads as easily as the theme text
// rather than barely (a black font becomes a light grey, not a dim one).
export const REPLACED_STUDY_TEXT_CONTRAST = 7

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

export function parseCssColor(value: string | null | undefined): Rgb | null {
  if (!value) return null
  const color = value.trim().toLowerCase()

  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(color)
  if (hex) {
    const digits =
      hex[1].length === 3
        ? hex[1]
            .split('')
            .map(digit => digit + digit)
            .join('')
        : hex[1]
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
    }
  }

  const rgb = /^rgba?\(([^)]+)\)$/.exec(color)
  if (rgb) {
    const parts = rgb[1].split(/[\s,/]+/).filter(Boolean)
    if (parts.length < 3) return null
    // A see-through color is left alone: what shows depends on what lies beneath it.
    if (parts.length > 3 && parseFloat(parts[3]) < 1) return null
    const [r, g, b] = parts.slice(0, 3).map(part => Number(part))
    if ([r, g, b].some(channel => !Number.isFinite(channel))) return null
    return { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255) }
  }

  return null
}

const toHex = ({ r, g, b }: Rgb) =>
  '#' +
  [r, g, b]
    .map(channel =>
      Math.round(clamp(channel, 0, 255))
        .toString(16)
        .padStart(2, '0')
    )
    .join('')

function relativeLuminance({ r, g, b }: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map(channel => {
    const c = channel / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

type Hsl = { h: number; s: number; l: number }

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255]
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h: number
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
  else if (max === gn) h = (bn - rn) / d + 2
  else h = (rn - gn) / d + 4
  return { h: h / 6, s, l }
}

function hslToRgb({ h, s, l }: Hsl): Rgb {
  if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 }
  const hueToChannel = (p: number, q: number, t: number) => {
    let tt = t
    if (tt < 0) tt += 1
    if (tt > 1) tt -= 1
    if (tt < 1 / 6) return p + (q - p) * 6 * tt
    if (tt < 1 / 2) return q
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6
    return p
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  return {
    r: hueToChannel(p, q, h + 1 / 3) * 255,
    g: hueToChannel(p, q, h) * 255,
    b: hueToChannel(p, q, h - 1 / 3) * 255,
  }
}

// Moves the lightness of `color` away from `ground`, in small steps, until the two reach
// `minContrast`; the hue and saturation stay. Returns the first step that reads.
function separateFrom(color: Rgb, ground: Rgb, minContrast: number): Rgb {
  if (contrastRatio(color, ground) >= minContrast) return color
  const hsl = rgbToHsl(color)
  const step = relativeLuminance(ground) > 0.5 ? -0.01 : 0.01
  let candidate = color
  for (let l = hsl.l + step; l >= 0 && l <= 1; l += step) {
    candidate = hslToRgb({ ...hsl, l: clamp(l) })
    if (contrastRatio(candidate, ground) >= minContrast) return candidate
  }
  return hslToRgb({ ...hsl, l: step < 0 ? 0 : 1 })
}

export type StudyColorGround = {
  /** The theme's text color, shown where the Study sets no font color. */
  text: string
  /** The page behind the Study. */
  background: string
  /** The theme's link color, shown on verse, Strong and entity links. */
  link?: string
}

/**
 * The highlight to show in place of a stored highlight color so that the theme text reads on
 * it, or null when the stored color already reads (or can't be read).
 */
export function readableStudyHighlight(
  background: string,
  ground: StudyColorGround
): string | null {
  const color = parseCssColor(background)
  const text = parseCssColor(ground.text)
  if (!color || !text || contrastRatio(color, text) >= MIN_STUDY_TEXT_CONTRAST) return null
  return toHex(separateFrom(color, text, MIN_STUDY_TEXT_CONTRAST))
}

/**
 * The font color to show in place of a stored font color so that it reads on the given
 * highlight (as shown) or, without one, on the page; null when the stored color already reads.
 */
export function readableStudyTextColor(
  color: string,
  ground: StudyColorGround,
  highlight?: string | null
): string | null {
  const text = parseCssColor(color)
  const behind = parseCssColor(highlight) ?? parseCssColor(ground.background)
  if (!text || !behind || contrastRatio(text, behind) >= MIN_STUDY_TEXT_CONTRAST) return null
  return toHex(separateFrom(text, behind, REPLACED_STUDY_TEXT_CONTRAST))
}
