import { useEffect, useImperativeHandle, useRef } from 'react'
import type { View } from 'react-native'

import type { CurlBookPage, CurlBookScene } from '~features/bible/pageCurl/curlBook'
import {
  MODE_COLOR,
  MODE_TINT,
  VERTEX_FLOATS,
  type CurlMesh,
  type Rgba,
} from '~features/bible/pageCurl/vendor/geometry/mesh'

import { paintPage } from './paintPage.web'
import type { CurlSurfaceProps } from './types'

/** A painted page, and its pixels per point. */
export type PageCapture = { canvas: HTMLCanvasElement; scale: number }

let webgl: boolean | undefined
/** Whether a page can curl here: a browser without WebGL changes page at once. */
export const canCurl = () => {
  if (webgl === undefined) {
    const gl = document.createElement('canvas').getContext('webgl')
    webgl = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return webgl
}

// The mesh's own three ways of drawing (mesh.ts); its colours are premultiplied, as WebGL blends.
const VERTEX = `
attribute vec2 position;
attribute vec2 place;
attribute vec4 tint;
uniform vec2 surface;
uniform vec2 origin;
varying vec2 at;
varying vec4 color;
void main() {
  vec2 p = (position + origin) / surface;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  at = place;
  color = tint;
}`
const FRAGMENT = `
precision highp float;
uniform sampler2D page;
uniform vec4 source;
uniform vec2 toTexture;
uniform float flip;
uniform float textured;
uniform vec4 paper;
varying vec2 at;
varying vec4 color;
void main() {
  if (textured < 0.5) { gl_FragColor = color; return; }
  if (paper.a > 0.0) { gl_FragColor = paper * color; return; }
  float x = flip > 0.5 ? source.y - at.x : at.x;
  gl_FragColor = texture2D(page, vec2(x + source.x, at.y) * toTexture) * color;
}`

type Pen = ReturnType<typeof createPen>

const createPen = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true })
  if (!gl) throw new Error('KIDS_BOOK_NO_WEBGL')
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) throw new Error('KIDS_BOOK_SHADER')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('KIDS_BOOK_SHADER')
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  const stride = VERTEX_FLOATS * 4
  for (const [name, size, offset] of [
    ['position', 2, 0],
    ['place', 2, 8],
    ['tint', 4, 16],
  ] as const) {
    const location = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset)
  }
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const surface = uniform('surface')
  const origin = uniform('origin')
  const source = uniform('source')
  const toTexture = uniform('toTexture')
  const flip = uniform('flip')
  const textured = uniform('textured')
  const paper = uniform('paper')
  const textures = new Map<PageCapture, WebGLTexture>()

  const take = (capture: PageCapture) => {
    const known = textures.get(capture)
    if (known) return gl.bindTexture(gl.TEXTURE_2D, known)
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    for (const [name, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ])
      gl.texParameteri(gl.TEXTURE_2D, name, value)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, capture.canvas)
    textures.set(capture, texture)
  }

  /** `ratio`: the units of the texture coordinates in a point. */
  const setPage = (
    page: CurlBookPage<PageCapture>,
    ratio: number,
    mirrored: boolean,
    blank: Rgba
  ) => {
    const { capture } = page
    gl.uniform4f(paper, blank[0], blank[1], blank[2], capture ? 0 : 1)
    if (!capture) return
    take(capture)
    gl.uniform4f(source, page.x * ratio, page.width * ratio, 0, 0)
    const k = capture.scale / ratio
    gl.uniform2f(toTexture, k / capture.canvas.width, k / capture.canvas.height)
    gl.uniform1f(flip, mirrored ? 1 : 0)
  }

  return {
    clear: () => {
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    },
    begin: (width: number, height: number) => {
      const scale = Math.min(3, window.devicePixelRatio || 1)
      const w = Math.round(width * scale)
      const h = Math.round(height * scale)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, w, h)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(surface, width, height)
    },
    flat: (
      page: CurlBookPage<PageCapture>,
      at: { x: number; y: number },
      height: number,
      blank: Rgba
    ) => {
      setPage(page, 1, false, blank)
      gl.uniform2f(origin, at.x, at.y)
      gl.uniform1f(textured, 1)
      const { width } = page
      const corner = (x: number, y: number) => [x, y, x, y, 1, 1, 1, 1]
      const corners = [
        corner(0, 0),
        corner(width, 0),
        corner(0, height),
        corner(width, height),
      ].flat()
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.DYNAMIC_DRAW)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },
    mesh: (
      mesh: CurlMesh,
      page: CurlBookPage<PageCapture>,
      at: { x: number; y: number },
      ratio: number,
      mirrored: boolean,
      blank: Rgba
    ) => {
      setPage(page, ratio, mirrored, blank)
      gl.uniform2f(origin, at.x, at.y)
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.DYNAMIC_DRAW)
      for (const { mode, first, count } of mesh.draws) {
        // The pages are opaque: a colour times their alpha is that colour.
        gl.uniform1f(textured, mode === MODE_COLOR || mode === MODE_TINT ? 0 : 1)
        gl.drawArrays(gl.TRIANGLE_STRIP, first, count)
      }
    },
    release: (capture: PageCapture) => {
      const texture = textures.get(capture)
      if (texture) gl.deleteTexture(texture)
      textures.delete(capture)
      // Safari frees a canvas's memory late unless it is emptied.
      capture.canvas.width = 0
      capture.canvas.height = 0
    },
    destroy: () => {
      textures.forEach(texture => gl.deleteTexture(texture))
      textures.clear()
    },
  }
}

/**
 * Draws the turning page in a browser: the very mesh the Bible reader's curl is made of, with
 * WebGL in the place of Skia, which the web version does not load.
 */
const CurlSurface = ({ ref, book, paper }: CurlSurfaceProps<PageCapture>) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pen = useRef<Pen | null>(null)

  useEffect(
    () => () => {
      pen.current?.destroy()
      pen.current = null
    },
    []
  )

  useImperativeHandle(ref, () => ({
    capture: (view: View, width: number) => paintPage(view as unknown as HTMLElement, width),
    release: capture => pen.current?.release(capture),
    draw: (scene: CurlBookScene<PageCapture> | null) => {
      const element = canvas.current
      if (!element) return
      if (!scene) {
        pen.current?.clear()
        return
      }
      pen.current ??= createPen(element)
      const current = pen.current
      current.begin(element.clientWidth, element.clientHeight)
      for (const { page, x } of scene.flat)
        current.flat(page, { x: book.x + x, y: book.y }, book.height, paper)
      scene.layers((mesh, { page, frame, pixelRatio, flip }) =>
        current.mesh(
          mesh,
          page,
          { x: book.x + frame[0], y: book.y + frame[1] },
          pixelRatio,
          flip,
          paper
        )
      )
    },
  }))

  return (
    <canvas
      ref={canvas}
      aria-hidden
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    />
  )
}

export default CurlSurface
