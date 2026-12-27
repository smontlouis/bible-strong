// Strobi for HyperFrames: the avatar engine of bible-strong-avatar-lab, driven by time alone.
// The web renderer (@bible-strong/avatar-web) runs on requestAnimationFrame, which HyperFrames
// cannot seek. Here the engine is replayed in fixed steps of 1/120 s from t = 0, applying a
// track of dated commands (state, face, gaze, gestures), so a frame depends on t only and every
// render is identical. Drawing is the web renderer's own paint(), copied (same author, MIT).
//
// Build: node design/video/strobi-rig/build-rig.mjs [outfile]  ->  a script that sets the global
// StrobiRig (see README.md). Brought back from the film « Le voyage de Strobi » (2026-12-03).
import {
  advanceEngine,
  characterOf,
  createAvatarEngine,
  engineClipOf,
  engineFrame,
  playEngineClip,
  pokeEngine,
  renderCharacterFrame,
  seedOfName,
  setEngineFace,
  setEngineLookAt,
  setEngineState,
  setEnginePose,
  releaseEnginePose,
  type AvatarCharacter,
  type AvatarEngine,
  type CharacterScene,
  type GestureName,
  type FreePose,
} from '../../../../bible-strong-avatar-lab/packages/avatar-core/src/index'
// The app's Strobi, the reference file (docs/design/strobi.md).
import strobiJson from '../../../apps/expo/src/features/study-assistant/strobi.avatar.json'

const STEP = 1 / 120
const MARK_SLOTS = 12
const svgNamespace = 'http://www.w3.org/2000/svg'

export type Command = {
  state?: string
  clip?: string
  face?: string | null
  lookAt?: [number, number] | null
  poke?: GestureName
  /** Hold the head and body still in this pose (e.g. { rotation: [0, 0, 0] } while rolling); null lets go smoothly. */
  pose?: FreePose | null
}
/** [seconds, command], in order. */
export type Track = ReadonlyArray<readonly [number, Command]>

const element = (name: string, attributes: Record<string, string> = {}) => {
  const created = document.createElementNS(svgNamespace, name)
  for (const [key, value] of Object.entries(attributes)) created.setAttribute(key, value)
  return created
}

// ---- from @bible-strong/avatar-web: the SVG made once, then attributes written per frame ----
const buildPicture = (character: AvatarCharacter, id: string) => {
  const slots = character.body.nodes.length + 2
  const svg = element('svg', { viewBox: '-150 -150 300 300', 'aria-hidden': 'true' }) as SVGSVGElement
  svg.style.display = 'block'
  svg.style.width = '100%'
  svg.style.height = '100%'
  svg.style.overflow = 'visible'
  const defs = element('defs')
  const headClip = element('path')
  const headClipPath = element('clipPath', { id: `${id}-head` })
  headClipPath.append(headClip)
  defs.append(headClipPath)
  const frontClips = Array.from({ length: slots }, (_, index) => {
    const shape = element('path')
    const clip = element('clipPath', { id: `${id}-front-${index}` })
    clip.append(shape)
    defs.append(clip)
    return shape
  })
  const marks = Array.from({ length: MARK_SLOTS }, () =>
    element('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
  )
  const body = element('g')
  const backGroup = element('g')
  const back = Array.from({ length: slots }, () => element('path'))
  backGroup.append(...back)
  const head = element('path')
  const face = element('g', { 'clip-path': `url(#${id}-head)` })
  const left = element('path')
  const right = element('path')
  const nose = element('path')
  const mouth = element('path')
  face.append(left, right, nose, mouth)
  const frontGroup = element('g')
  const front = Array.from({ length: slots }, () => element('path'))
  frontGroup.append(...front)
  const disc = element('path')
  body.append(backGroup, head, face, frontGroup, disc)
  svg.append(defs, ...marks, body)
  return { svg, slots, headClip, frontClips, marks, body, backGroup, back, head, face, left, right, nose, mouth, frontGroup, front, disc }
}
type Picture = ReturnType<typeof buildPicture>

const paint = (picture: Picture, scene: CharacterScene, id: string) => {
  const { geometry, colors, bodyColors, transform, spinner } = scene
  const round = spinner?.round ?? 0
  const fading = String(1 - round)
  picture.body.setAttribute('transform', `matrix(${transform.join(' ')})`)
  picture.body.setAttribute('opacity', String(scene.opacity))
  picture.head.setAttribute('d', geometry.headPath)
  picture.head.setAttribute('fill', colors.body)
  picture.head.setAttribute('visibility', round >= 0.999 ? 'hidden' : 'visible')
  picture.headClip.setAttribute('d', geometry.headPath)
  picture.left.setAttribute('d', geometry.leftVisible ? geometry.leftPath : '')
  picture.right.setAttribute('d', geometry.rightVisible ? geometry.rightPath : '')
  picture.nose.setAttribute('d', geometry.nosePath)
  picture.mouth.setAttribute('d', geometry.mouthPath)
  picture.face.setAttribute('fill', colors.eyes)
  picture.face.setAttribute('opacity', fading)
  picture.backGroup.setAttribute('opacity', fading)
  picture.frontGroup.setAttribute('opacity', fading)
  for (let index = 0; index < picture.slots; index += 1) {
    const backPath = picture.back[index]
    backPath.setAttribute('d', geometry.backPaths[index] ?? '')
    backPath.setAttribute('fill', bodyColors.back[index] ?? colors.body)
    const frontPath = picture.front[index]
    const clipped = geometry.frontClipPaths[index] ?? ''
    frontPath.setAttribute('d', geometry.frontPaths[index] ?? '')
    frontPath.setAttribute('fill', bodyColors.front[index] ?? colors.body)
    picture.frontClips[index].setAttribute('d', clipped)
    if (clipped) frontPath.setAttribute('clip-path', `url(#${id}-front-${index})`)
    else frontPath.removeAttribute('clip-path')
  }
  picture.disc.setAttribute('d', spinner && round > 0 ? spinner.disc : '')
  picture.disc.setAttribute('fill', colors.body)
  picture.disc.setAttribute('opacity', String(round))
  for (let index = 0; index < MARK_SLOTS; index += 1) {
    const mark = spinner?.marks[index]
    const path = picture.marks[index]
    path.setAttribute('d', mark?.d ?? '')
    if (!mark) continue
    path.setAttribute('opacity', String(mark.opacity))
    if (mark.strokeWidth === undefined) {
      path.setAttribute('fill', colors.body)
      path.setAttribute('stroke', 'none')
    } else {
      path.setAttribute('fill', 'none')
      path.setAttribute('stroke', colors.body)
      path.setAttribute('stroke-width', String(mark.strokeWidth))
    }
  }
}
// ---- end of the copy ----

let instances = 0

/**
 * The middle of the body, as fractions of the mount's box ([0.5, 0.5] = its centre). The head is
 * an ellipse drawn from one end of its long axis to the other, so its centre is the middle of
 * those two points; any other outline falls back to the middle of its points. Scenes put their
 * spins there, so Strobi turns on himself and not around a point under him.
 */
const centerOf = (scene: CharacterScene): [number, number] => {
  const d = scene.geometry.headPath
  let cx = 0
  let cy = 0
  const arc = /^M([-\d.]+) ([-\d.]+)A[-\d.]+ [-\d.]+ [-\d.]+ \d \d ([-\d.]+) ([-\d.]+)/.exec(d)
  if (arc) {
    cx = (Number(arc[1]) + Number(arc[3])) / 2
    cy = (Number(arc[2]) + Number(arc[4])) / 2
  } else {
    const numbers = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (let i = 0; i + 1 < numbers.length; i += 2) {
      x0 = Math.min(x0, numbers[i]); x1 = Math.max(x1, numbers[i])
      y0 = Math.min(y0, numbers[i + 1]); y1 = Math.max(y1, numbers[i + 1])
    }
    if (Number.isFinite(x0)) { cx = (x0 + x1) / 2; cy = (y0 + y1) / 2 }
  }
  const [a, b, c, dd, e, f] = scene.transform
  const x = a * cx + c * cy + e
  const y = b * cx + dd * cy + f
  return [(x + 150) / 300, (y + 150) / 300]
}

/**
 * Mount Strobi in `mount` and return `at(t)`, which draws the frame for t seconds (local to the
 * composition). Seeking forward continues from the last frame; seeking back replays from 0.
 * Both paths take the same fixed steps, so they give the same picture.
 */
export function create(mount: HTMLElement, options: { track: Track; seed?: number; colors?: { body?: string; eyes?: string } }) {
  const character = characterOf(strobiJson)
  if (options.colors) Object.assign(character.colors, options.colors)
  const id = `strobi-rig-${++instances}`
  const picture = buildPicture(character, id)
  mount.append(picture.svg)
  const track = [...options.track].sort((a, b) => a[0] - b[0])
  const seed = options.seed ?? seedOfName(character.name ?? 'Strobi')

  let engine: AvatarEngine
  let steps = 0
  let next = 0
  const reset = () => {
    engine = createAvatarEngine({ seed })
    setEngineState(engine, 'idle')
    steps = 0
    next = 0
    apply(0)
  }
  const apply = (time: number) => {
    while (next < track.length && track[next][0] <= time + 1e-9) {
      const command = track[next][1]
      if (command.state) setEngineState(engine, command.state)
      if (command.clip) {
        const clip = engineClipOf(engine, command.clip)
        if (clip) playEngineClip(engine, clip)
      }
      if (command.face !== undefined) setEngineFace(engine, command.face)
      if (command.lookAt !== undefined) setEngineLookAt(engine, command.lookAt)
      if (command.poke) pokeEngine(engine, command.poke)
      if (command.pose !== undefined) {
        if (command.pose) setEnginePose(engine, command.pose)
        else releaseEnginePose(engine)
      }
      next += 1
    }
  }
  reset()

  const at = (t: number) => {
    const target = Math.max(0, Math.round(t / STEP))
    if (target < steps) reset()
    while (steps < target) {
      advanceEngine(engine, STEP)
      steps += 1
      apply(steps * STEP)
    }
    const scene = renderCharacterFrame(character, engineFrame(engine))
    paint(picture, scene, id)
    return centerOf(scene)
  }
  return { at, svg: picture.svg }
}
