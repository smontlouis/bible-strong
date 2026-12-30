import { useStore } from 'jotai'
import { useEffect } from 'react'
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated'

import { toldAtom } from '../listen/telling'
import { CALM_FACE, CURIOUS, FACE_LIST, LAUGHING, SAD, type Face } from './faces'
import type { TellerLine } from './line'
import { SHAPE_LIST } from './lips'

/** Everything that moves in her portrait, a frame at a time. */
export type TellerPose = Face & {
  clock: number
  /** The second of the recording she says, which runs between two steps of the player. */
  second: number
  heard: number
  heardAt: number
  current: number
  width: number
  open: number
  round: number
  teeth: number
  /** Whether she is saying something, from 0 to 1: a smile comes back whole in her silences. */
  talk: number
  /** How far her mouth has been open of late: her head nods with it. */
  voice: number
  blinkAt: number
  nextBlink: number
  laughAt: number
  laugh: number
  /** Where she looks, and how far her eyes then her head have followed. */
  lookX: number
  lookY: number
  nextLook: number
  eyeX: number
  eyeY: number
  headX: number
  headY: number
}

const START: TellerPose = {
  ...FACE_LIST[CALM_FACE],
  clock: 0,
  second: -1,
  heard: -1,
  heardAt: -1,
  current: CALM_FACE,
  width: 1,
  open: 0,
  round: 0,
  teeth: 0,
  talk: 0,
  voice: 0,
  blinkAt: -9,
  nextBlink: 1.5,
  laughAt: -9,
  laugh: 0,
  lookX: 0,
  lookY: 0,
  nextLook: 1.4,
  eyeX: 0,
  eyeY: 0,
  headX: 0,
  headY: 0,
}

/** The mouth is ahead of the sound, as lips are. */
const AHEAD = 0.05
const FACE_AHEAD = 0.25
/** Without news of the voice for as long, she is silent. */
const SILENT_AFTER = 0.16
export const BLINK = 0.17

/** The last of these moments that has come, or -1. */
const lastBefore = (moments: number[], second: number) => {
  'worklet'
  let low = 0
  let high = moments.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (moments[middle] <= second) low = middle + 1
    else high = middle
  }
  return low - 1
}

/** Towards a value, most of the way in `time` seconds. */
const towards = (from: number, to: number, elapsed: number, time: number) => {
  'worklet'
  return from + (to - from) * (1 - Math.exp(-elapsed / time))
}

const moved = (
  pose: TellerPose,
  elapsed: number,
  said: number | undefined,
  line: TellerLine,
  glance: readonly [number, number]
): TellerPose => {
  'worklet'
  const clock = pose.clock + elapsed
  const next = { ...pose, clock }

  // The player tells its second every few frames: in between it goes on by itself.
  if (said !== undefined && said !== pose.heard) {
    next.heard = said
    next.heardAt = clock
    const guess = pose.second + elapsed
    next.second = Math.abs(said - guess) > 0.25 ? said : guess + (said - guess) * 0.2
  } else next.second = pose.second + elapsed
  const speaks = said !== undefined && clock - next.heardAt < SILENT_AFTER

  const wanted =
    said === undefined
      ? CALM_FACE
      : (line.face[lastBefore(line.faceAt, next.second + FACE_AHEAD)] ?? CALM_FACE)
  if (wanted !== pose.current) {
    next.current = wanted
    // A face changes behind a blink.
    next.blinkAt = clock
    if (LAUGHING.includes(wanted)) next.laughAt = clock + 0.35
  }
  const face = FACE_LIST[wanted]
  next.smile = towards(pose.smile, face.smile, elapsed, 0.13)
  next.brows = towards(pose.brows, face.brows, elapsed, 0.13)
  next.lifted = towards(pose.lifted, face.lifted, elapsed, 0.13)
  next.frown = towards(pose.frown, face.frown, elapsed, 0.13)
  next.eyes = towards(pose.eyes, face.eyes, elapsed, 0.13)
  next.tilt = towards(pose.tilt, face.tilt, elapsed, 0.13)
  next.near = towards(pose.near, face.near, elapsed, 0.13)

  const key = speaks ? lastBefore(line.at, next.second + AHEAD) : -1
  const shape = line.shape[key] ?? 0
  const [width, open, round, teeth] = SHAPE_LIST[shape]
  next.talk = towards(pose.talk, shape ? 1 : 0, elapsed, shape ? 0.06 : 0.22)
  // Two words are never said quite alike.
  const strength = 0.82 + 0.16 * Math.sin(key * 1.7)
  next.width = towards(pose.width, width, elapsed, 0.045)
  next.open = towards(pose.open, open * strength, elapsed, open ? 0.036 : 0.024)
  next.round = towards(pose.round, round, elapsed, 0.05)
  next.teeth = towards(pose.teeth, teeth, elapsed, 0.05)
  next.voice = towards(pose.voice, Math.min(1, next.open / 40), elapsed, 0.16)

  if (clock > pose.nextLook) {
    const chance = Math.random()
    if (chance < (speaks ? 0.55 : 0.4)) next.lookX = next.lookY = 0
    else if (chance < 0.72) {
      next.lookX = glance[0]
      next.lookY = glance[1]
    } else if (chance < 0.87) {
      next.lookX = -0.8 * Math.sign(glance[0] || 1)
      next.lookY = -0.05
    } else {
      next.lookX = Math.random() - 0.5
      next.lookY = -0.7
    }
    if (wanted === CURIOUS) next.lookY = -0.7
    if (wanted === SAD) next.lookY = 0.6
    const away = next.lookX !== 0 || next.lookY !== 0
    next.nextLook = clock + (away ? 0.8 + Math.random() * 1.1 : 1.4 + Math.random() * 2.4)
    if (Math.random() < 0.35) next.blinkAt = clock
  }
  if (clock > pose.nextBlink) {
    next.blinkAt = clock
    // At times twice in a row.
    next.nextBlink = clock + (Math.random() < 0.15 ? 0.3 : 1.8 + Math.random() * 3.4)
  }
  next.eyeX = towards(pose.eyeX, next.lookX, elapsed, 0.035)
  next.eyeY = towards(pose.eyeY, next.lookY, elapsed, 0.035)
  next.headX = towards(pose.headX, next.lookX * 0.75, elapsed, 0.2)
  next.headY = towards(pose.headY, next.lookY * 0.7, elapsed, 0.2)
  const laughs = clock > next.laughAt && clock < next.laughAt + 0.85
  next.laugh = towards(pose.laugh, laughs ? 1 : 0, elapsed, 0.04)
  return next
}

/**
 * Brings the storyteller to life: her mouth follows the words, her face the directions the voice
 * was given; she blinks, breathes and looks around by herself.
 */
export const useTellerPose = ({
  line,
  speaking,
  page,
  glance,
  active,
  opened,
}: {
  line: TellerLine
  speaking: boolean
  page: number
  /** Where the picture of the page is, from her: she looks at it as it comes. */
  glance: readonly [x: number, y: number]
  active: boolean
  /** From her small picture, 0, to the whole page, 1. */
  opened: SharedValue<number>
}) => {
  const pose = useSharedValue(START)
  const told = useSharedValue<number | undefined>(undefined)
  const lines = useSharedValue(line)
  const picture = useSharedValue(glance)
  const [x, y] = glance
  const store = useStore()
  // Twenty-five times a second: it goes to her without a render.
  useEffect(() => {
    const hear = () => told.set(speaking ? store.get(toldAtom)?.second : undefined)
    hear()
    return store.sub(toldAtom, hear)
  }, [store, told, speaking])
  useEffect(() => lines.set(line), [lines, line])
  useEffect(() => {
    picture.set([x, y])
    pose.set(now => {
      'worklet'
      return { ...now, lookX: x, lookY: y, nextLook: now.clock + 1.5 }
    })
  }, [picture, pose, x, y, page])
  const held = useSharedValue(0)
  const frame = useFrameCallback(({ timeSincePreviousFrame }) => {
    const elapsed = Math.min(0.05, (timeSincePreviousFrame ?? 16) / 1000)
    // While the circle travels, about a quarter of a second, the frames are all for it: her face
    // is drawn again as it arrives, where it would have been.
    const way = opened.get()
    if (way > 0.02 && way < 0.9) {
      held.set(held.get() + elapsed)
      return
    }
    pose.set(moved(pose.get(), elapsed + held.get(), told.get(), lines.get(), picture.get()))
    held.set(0)
  }, false)
  useEffect(() => {
    frame.setActive(active)
  }, [frame, active])
  return pose
}
