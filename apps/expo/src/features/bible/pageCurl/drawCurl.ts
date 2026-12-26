// Draws a turn with Skia: the pages lying flat, then the curl meshes of the turning page. Adapted
// from pagecurl's React Native drawing (vendor/README.md): its pages are pictures of one view
// each; here a page is one half of a capture of the whole reader (or all of it, one page at a
// time), and a page not captured yet is plain paper.
//
// The mesh comes as triangle strips in three modes (vertex colour, page × colour, colour × page
// alpha); consecutive strips of one mode go out as a single indexed triangle list, and the page
// is a runtime shader evaluated at the vertices' texture coordinates.

import {
  BlendMode,
  BlurStyle,
  FilterMode,
  MipmapMode,
  PaintStyle,
  Skia,
  StrokeCap,
  TileMode,
  VertexMode,
  type SkCanvas,
  type SkImage,
  type SkJSIInstance,
  type SkPicture,
  type SkShader,
} from '@shopify/react-native-skia'
import type { CurlBookScene } from './curlBook'
import {
  MODE_COLOR,
  MODE_TINT,
  VERTEX_FLOATS,
  type CurlMesh,
  type Rgba,
} from './vendor/geometry/mesh'

/** A picture of the whole reader, and its pixels per point. */
export type ReaderCapture = { image: SkImage; scale: number }

/** One page: a capture of the reader, or paper until there is one, and the part it takes. */
export type CurlPage = {
  capture: ReaderCapture | null
  /** Left edge of the page within the reader, and its width, in points. */
  x: number
  width: number
}

/** Where a turning page lies, in points of the reader, and how its picture is read. */
export type CurlLayerView = {
  frame: readonly [x: number, y: number, width: number, height: number]
  /** Device pixels per point the mesh was built for: its texture coordinates are in these. */
  pixelRatio: number
  /** Read the page mirrored (the page turned to, seen on the back of the leaf). */
  flip: boolean
}

const PAGE = `
uniform shader page;
uniform float scale;
uniform float offset;
uniform float width;
uniform float flip;
uniform float tint;
half4 main(float2 p) {
  float x = flip > 0.5 ? width - p.x : p.x;
  half4 c = page.eval(float2(x * scale + offset, p.y * scale));
  return tint > 0.5 ? half4(c.a) : c;
}`

let pageEffect: ReturnType<typeof Skia.RuntimeEffect.Make> = null
let white: SkShader | null = null

const color = ([r, g, b, a]: Rgba) => Skia.Color(`rgba(${r * 255}, ${g * 255}, ${b * 255}, ${a})`)

/**
 * Draws a page lying flat at `x` (points of the reader), from its capture or as paper. Returns the
 * Skia objects it made.
 */
export function drawFlatPage(
  canvas: SkCanvas,
  page: CurlPage,
  x: number,
  height: number,
  paper: Rgba
): SkJSIInstance<string>[] {
  const paint = Skia.Paint()
  if (!page.capture) {
    paint.setColor(color(paper))
    canvas.drawRect(Skia.XYWHRect(x, 0, page.width, height), paint)
    return [paint]
  }
  const { image, scale } = page.capture
  canvas.drawImageRectOptions(
    image,
    Skia.XYWHRect(page.x * scale, 0, page.width * scale, height * scale),
    Skia.XYWHRect(x, 0, page.width, height),
    FilterMode.Linear,
    MipmapMode.None,
    paint
  )
  return [paint]
}

/**
 * Draws one layer of a turn and returns the Skia objects it made, to be freed once the recording
 * no longer needs them.
 */
export function drawCurlMesh(
  canvas: SkCanvas,
  mesh: CurlMesh,
  page: CurlPage,
  view: CurlLayerView,
  paper: Rgba
): SkJSIInstance<string>[] {
  pageEffect ??= Skia.RuntimeEffect.Make(PAGE)
  white ??= Skia.Shader.MakeColor(Skia.Color('white'))
  if (!pageEffect) throw new Error('BOOK_PAGE_CURL_SHADER')
  const made: SkJSIInstance<string>[] = []
  const [fx, fy, fw] = view.frame
  const texWidth = fw * view.pixelRatio
  let shade: (tint: boolean) => SkShader
  if (page.capture) {
    const { image, scale: k } = page.capture
    const imageShader = image.makeShaderOptions(
      TileMode.Clamp,
      TileMode.Clamp,
      FilterMode.Linear,
      MipmapMode.None
    )
    made.push(imageShader)
    shade = tint => {
      // Image pixels per texture pixel, and where the page starts in the image.
      const shader = (pageEffect as NonNullable<typeof pageEffect>).makeShaderWithChildren(
        [k / view.pixelRatio, page.x * k, texWidth, view.flip ? 1 : 0, tint ? 1 : 0],
        [imageShader]
      )
      made.push(shader)
      return shader
    }
  } else {
    const paperShader = Skia.Shader.MakeColor(color(paper))
    made.push(paperShader)
    shade = () => paperShader
  }

  canvas.save()
  canvas.translate(fx, fy)
  const v = mesh.vertices
  const draws = mesh.draws
  for (let i = 0; i < draws.length; ) {
    const mode = draws[i]!.mode
    const positions: { x: number; y: number }[] = []
    const texs: { x: number; y: number }[] = []
    const colors: number[][] = []
    const indices: number[] = []
    for (; i < draws.length && draws[i]!.mode === mode; i++) {
      const { first, count } = draws[i]!
      const base = positions.length
      for (let n = 0; n < count; n++) {
        const o = (first + n) * VERTEX_FLOATS
        positions.push({ x: v[o]!, y: v[o + 1]! })
        texs.push({ x: v[o + 2]!, y: v[o + 3]! })
        // Skia takes straight colours; the mesh's are premultiplied.
        const a = v[o + 7]!
        const k1 = a > 0 ? 1 / a : 0
        colors.push([
          Math.min(1, v[o + 4]! * k1),
          Math.min(1, v[o + 5]! * k1),
          Math.min(1, v[o + 6]! * k1),
          a,
        ])
      }
      for (let n = 0; n + 2 < count; n++) indices.push(base + n, base + n + 1, base + n + 2)
    }
    if (!indices.length) continue
    const vertices = Skia.MakeVertices(
      VertexMode.Triangles,
      positions,
      texs,
      colors as unknown as Parameters<typeof Skia.MakeVertices>[3],
      indices,
      true
    )
    const paint = Skia.Paint()
    // Vertex colours are blended with the paint's shader: white leaves them as they are.
    paint.setShader(mode === MODE_COLOR ? white : shade(mode === MODE_TINT))
    canvas.drawVertices(vertices, BlendMode.Modulate, paint)
    made.push(vertices, paint)
  }
  canvas.restore()
  return made
}

/** The mark's radius, and the spinner's, in points. */
const TOUCH_RADIUS = 16
const SPINNER_RADIUS = 7

/**
 * Draws the mark under the finger while a page waits to lift: a disc of paper with a soft
 * shadow, and a spinner in it once the wait is long. Returns the Skia objects it made.
 */
export function drawTouch(
  canvas: SkCanvas,
  { x, y, opacity, spin }: { x: number; y: number; opacity: number; spin: number | null },
  ink: Rgba,
  paper: Rgba
): SkJSIInstance<string>[] {
  const shadow = Skia.Paint()
  shadow.setAntiAlias(true)
  shadow.setColor(color([0, 0, 0, 0.22 * opacity]))
  const blur = Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 4, true)
  shadow.setMaskFilter(blur)
  canvas.drawCircle(x, y + 2, TOUCH_RADIUS, shadow)
  const disc = Skia.Paint()
  disc.setAntiAlias(true)
  disc.setColor(color([paper[0], paper[1], paper[2], 0.92 * opacity]))
  canvas.drawCircle(x, y, TOUCH_RADIUS, disc)
  const ring = Skia.Paint()
  ring.setAntiAlias(true)
  ring.setStyle(PaintStyle.Stroke)
  ring.setStrokeWidth(1)
  ring.setColor(color([ink[0], ink[1], ink[2], 0.12 * opacity]))
  canvas.drawCircle(x, y, TOUCH_RADIUS, ring)
  const made: SkJSIInstance<string>[] = [shadow, blur, disc, ring]
  if (spin !== null) {
    const arc = Skia.Paint()
    arc.setAntiAlias(true)
    arc.setStyle(PaintStyle.Stroke)
    arc.setStrokeWidth(2)
    arc.setStrokeCap(StrokeCap.Round)
    arc.setColor(color([ink[0], ink[1], ink[2], 0.6 * opacity]))
    const r = SPINNER_RADIUS
    const oval = Skia.XYWHRect(x - r, y - r, r * 2, r * 2)
    canvas.drawArc(oval, (spin * 180) / Math.PI, 270, false, arc)
    made.push(arc)
  }
  return made
}

let noPicture: SkPicture | null = null

/** What a curl's canvas shows between two turns. */
export const emptyPicture = () => {
  if (!noPicture) {
    const recorder = Skia.PictureRecorder()
    recorder.beginRecording(Skia.XYWHRect(0, 0, 1, 1))
    noPicture = recorder.finishRecordingAsPicture()
  }
  return noPicture
}

/** Records a frame of a turn, the pages lying at `at` within the canvas. */
export function recordScene(
  scene: CurlBookScene<ReaderCapture>,
  at: { x: number; y: number; width: number; height: number },
  ink: Rgba,
  paper: Rgba
): SkPicture {
  const recorder = Skia.PictureRecorder()
  const canvas = recorder.beginRecording(
    Skia.XYWHRect(0, 0, at.x + at.width * 2, at.y + at.height * 2)
  )
  canvas.translate(at.x, at.y)
  const made: SkJSIInstance<string>[] = []
  for (const { page, x } of scene.flat) {
    made.push(...drawFlatPage(canvas, page, x, at.height, paper))
  }
  scene.layers((mesh, layer) => {
    made.push(...drawCurlMesh(canvas, mesh, layer.page, layer, paper))
  })
  if (scene.touch) made.push(...drawTouch(canvas, scene.touch, ink, paper))
  const picture = recorder.finishRecordingAsPicture()
  for (const m of made) m.dispose()
  return picture
}
