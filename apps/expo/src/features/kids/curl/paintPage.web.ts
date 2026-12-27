/**
 * Paints a page of the book as the browser shows it: a browser gives no picture of a part of its
 * page. It knows only what these pages are made of: colours, rounded corners, horizontal
 * or upright gradients, borders, shadows, pictures, icons and words. The words are laid where the browser laid them, so nothing moves
 * when the picture takes the page's place.
 */

const pictures = new Map<string, Promise<HTMLImageElement>>()
/** Pictures kept, newest last: those of the openings around the one shown. */
const KEPT_PICTURES = 24

/** A picture WebGL may read, which the page's own is not when it comes from another host. */
const loadPicture = (url: string) => {
  const known = pictures.get(url)
  if (known) return known
  const loading = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('KIDS_BOOK_PICTURE_FAILED'))
    image.src = url
  })
  loading.catch(() => pictures.delete(url))
  pictures.set(url, loading)
  while (pictures.size > KEPT_PICTURES) pictures.delete(pictures.keys().next().value as string)
  return loading
}

type Box = { left: number; top: number; width: number; height: number }

const isClear = (color: string) =>
  color === 'transparent' || /^rgba\(.*,\s*0\)$/.test(color.replace(/\s+/g, ' '))

const roundedPath = (context: CanvasRenderingContext2D, box: Box, radius: number) => {
  const r = Math.min(radius, box.width / 2, box.height / 2)
  context.beginPath()
  context.moveTo(box.left + r, box.top)
  context.arcTo(box.left + box.width, box.top, box.left + box.width, box.top + box.height, r)
  context.arcTo(box.left + box.width, box.top + box.height, box.left, box.top + box.height, r)
  context.arcTo(box.left, box.top + box.height, box.left, box.top, r)
  context.arcTo(box.left, box.top, box.left + box.width, box.top, r)
  context.closePath()
}

/** A gradient going left (270deg), right (90deg) or down, the only ones the pages have. */
const straightGradient = (context: CanvasRenderingContext2D, image: string, box: Box) => {
  // The browser leaves out the angle of a gradient that goes down.
  const angle = /linear-gradient\(\s*(?:(-?[\d.]+)deg)?/.exec(image)
  const stops = [...image.matchAll(/(rgba?\([^)]*\))\s*([\d.]+%)?/g)]
  if (!angle || stops.length < 2) return undefined
  const turn = Math.round(Number(angle[1] ?? 180)) % 360
  const leftwards = turn === 270
  const from = leftwards ? box.left + box.width : box.left
  const to = leftwards ? box.left : box.left + box.width
  const gradient =
    turn === 180
      ? context.createLinearGradient(0, box.top, 0, box.top + box.height)
      : context.createLinearGradient(from, 0, to, 0)
  stops.forEach(([, color, place], index) =>
    gradient.addColorStop(place ? parseFloat(place) / 100 : index / (stops.length - 1), color)
  )
  return gradient
}

/** The shadows a box throws, the first one on top as the browser lays them. */
const drawShadows = (
  context: CanvasRenderingContext2D,
  shadows: string,
  box: Box,
  radius: number,
  scale: number
) => {
  const thrown = shadows.matchAll(/(rgba?\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px[^,]*/g)
  for (const [shadow, color, x, y, blur] of [...thrown].reverse()) {
    if (shadow.includes('inset')) continue
    context.save()
    // The box itself is drawn away from the page: only its shadow falls on it. A canvas counts
    // the way there in its own points.
    const away = 10000
    context.shadowColor = color
    context.shadowBlur = Number(blur) * scale
    context.shadowOffsetX = (Number(x) + away) * scale
    context.shadowOffsetY = Number(y) * scale
    context.fillStyle = '#000'
    roundedPath(context, { ...box, left: box.left - away }, radius)
    context.fill()
    context.restore()
  }
}

/** The border of a box, the same on its four sides. */
const drawBorder = (
  context: CanvasRenderingContext2D,
  style: CSSStyleDeclaration,
  box: Box,
  radius: number
) => {
  const line = parseFloat(style.borderTopWidth) || 0
  if (!line || style.borderTopStyle !== 'solid' || isClear(style.borderTopColor)) return
  if (style.borderTopWidth !== style.borderBottomWidth) return
  context.strokeStyle = style.borderTopColor
  context.lineWidth = line
  const inner = {
    left: box.left + line / 2,
    top: box.top + line / 2,
    width: box.width - line,
    height: box.height - line,
  }
  roundedPath(context, inner, Math.max(0, radius - line / 2))
  context.stroke()
}

/** `place`: where the browser puts the picture in its frame, as in `50% 40%` or `50% 0px`. */
const drawCovering = (
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  box: Box,
  place: string
) => {
  const [across = 0.5, down = 0.5] = place
    .split(' ')
    .map(part => (part.endsWith('%') ? parseFloat(part) / 100 : 0))
  const scale = Math.max(box.width / image.naturalWidth, box.height / image.naturalHeight)
  const width = box.width / scale
  const height = box.height / scale
  context.drawImage(
    image,
    (image.naturalWidth - width) * across,
    (image.naturalHeight - height) * down,
    width,
    height,
    box.left,
    box.top,
    box.width,
    box.height
  )
}

const drawWords = (
  context: CanvasRenderingContext2D,
  node: Text,
  style: CSSStyleDeclaration,
  origin: DOMRect
) => {
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  context.fillStyle = style.color
  context.textBaseline = 'alphabetic'
  const metrics = context.measureText('x')
  const range = document.createRange()
  for (const word of node.data.matchAll(/\S+/g)) {
    range.setStart(node, word.index)
    range.setEnd(node, word.index + word[0].length)
    // A word the browser broke over two lines has a rectangle on each: rare enough to go whole.
    const rect = range.getClientRects()[0]
    if (!rect) continue
    const left = rect.left - origin.left
    // A browser draws its lines from a whole point, whatever their measured place.
    const baseline = Math.round(rect.top) - origin.top + Math.round(metrics.fontBoundingBoxAscent)
    context.fillText(word[0], left, baseline)
    if (style.textDecorationLine.includes('underline')) {
      const size = parseFloat(style.fontSize)
      const thickness = Math.max(1, size * 0.06)
      const dotted = style.textDecorationStyle === 'dotted'
      const dot = dotted ? thickness : rect.width
      context.fillStyle = style.textDecorationColor
      for (let x = 0; x < rect.width; x += dot * 2)
        context.fillRect(left + x, baseline + size * 0.11, dot, thickness)
      context.fillStyle = style.color
    }
  }
}

/** A stroke of an icon, where and as large as the browser shows it. */
const drawStroke = (
  context: CanvasRenderingContext2D,
  path: SVGPathElement,
  style: CSSStyleDeclaration,
  origin: DOMRect
) => {
  const place = path.getScreenCTM()
  const shape = path.getAttribute('d')
  if (!place || !shape || style.stroke === 'none') return
  context.save()
  context.transform(place.a, place.b, place.c, place.d, place.e - origin.left, place.f - origin.top)
  context.strokeStyle = style.stroke
  context.lineWidth = parseFloat(style.strokeWidth)
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.stroke(new Path2D(shape))
  context.restore()
}

/** Resolves once every picture of the page can be painted. */
export const loadPage = async (page: HTMLElement) => {
  const urls = Array.from(page.querySelectorAll('img'), image => image.src).filter(Boolean)
  const loaded = await Promise.all(
    urls.map(url =>
      loadPicture(url).then(
        image => [url, image] as const,
        () => undefined
      )
    )
  )
  return new Map(loaded.filter(entry => entry !== undefined))
}

export const paintPage = async (page: HTMLElement, width: number) => {
  const images = await loadPage(page)
  await document.fonts.ready
  const scale = Math.min(3, window.devicePixelRatio || 1)
  const origin = page.getBoundingClientRect()
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(origin.height * scale)
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('KIDS_BOOK_NO_CANVAS')
  context.imageSmoothingQuality = 'high'
  context.scale(scale, scale)

  const paint = (element: Element) => {
    const style = getComputedStyle(element)
    const opacity = Number(style.opacity)
    if (style.display === 'none' || style.visibility === 'hidden' || opacity === 0) return
    const rect = element.getBoundingClientRect()
    const box = {
      left: rect.left - origin.left,
      top: rect.top - origin.top,
      width: rect.width,
      height: rect.height,
    }
    const radius = parseFloat(style.borderTopLeftRadius) || 0
    context.save()
    context.globalAlpha *= opacity
    if (style.boxShadow !== 'none') drawShadows(context, style.boxShadow, box, radius, scale)
    if (!isClear(style.backgroundColor)) {
      context.fillStyle = style.backgroundColor
      roundedPath(context, box, radius)
      context.fill()
    }
    if (style.backgroundImage !== 'none') {
      const gradient = straightGradient(context, style.backgroundImage, box)
      if (gradient) {
        context.fillStyle = gradient
        context.fillRect(box.left, box.top, box.width, box.height)
      }
    }
    drawBorder(context, style, box, radius)
    if (style.overflowX !== 'visible' && box.width > 0) {
      roundedPath(context, box, radius)
      context.clip()
    }
    if (element instanceof HTMLImageElement) {
      const image = images.get(element.src)
      if (image) drawCovering(context, image, box, style.objectPosition)
    }
    if (element instanceof SVGPathElement) drawStroke(context, element, style, origin)
    element.childNodes.forEach(child => {
      if (child instanceof Element) paint(child)
      else if (child instanceof Text) drawWords(context, child, style, origin)
    })
    context.restore()
  }
  paint(page)
  return { canvas, scale }
}
