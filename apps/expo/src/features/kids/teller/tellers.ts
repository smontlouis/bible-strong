import { useAtom } from 'jotai'

import atomWithAsyncStorage from '~helpers/atomWithAsyncStorage'

type Place = readonly [x: number, y: number]
type Cut = { source: number; x: number; y: number; size: Place }

/**
 * A portrait is painted once, in a square of 1200; its parts are cut out of it, and laid over it
 * where they were. Every measure is a point of that square.
 */
export type TellerLook = {
  body: number
  head: number
  nose: Cut
  /** The left one, then the right one, and what each turns around. */
  brows: readonly [Cut & { middle: Place }, Cut & { middle: Place }]
  eyes: { x: Place; y: number; radius: Place; shine: Place }
  neck: Place
  mouth: Place
  lip: string
  /** The part of it a round picture shows: from its left, from its top, and how wide. */
  face: { left: number; top: number; size: number }
  /** That part, painted small. */
  small: number
}

/** The women who tell the stories, all with the same voice. */
export const TELLERS = {
  headband: {
    body: require('~assets/images/kids/teller/headband/body.webp'),
    head: require('~assets/images/kids/teller/headband/head.webp'),
    nose: {
      source: require('~assets/images/kids/teller/headband/nose.webp'),
      x: 555,
      y: 510,
      size: [107, 183],
    },
    brows: [
      {
        source: require('~assets/images/kids/teller/headband/brow-left.webp'),
        x: 433,
        y: 455,
        size: [126, 74],
        middle: [496, 492],
      },
      {
        source: require('~assets/images/kids/teller/headband/brow-right.webp'),
        x: 640,
        y: 455,
        size: [124, 75],
        middle: [702, 492],
      },
    ],
    eyes: { x: [504, 695], y: 580, radius: [17.5, 27], shine: [6.5, -12.5] },
    neck: [605, 870],
    mouth: [605, 722],
    lip: '#5e2c18',
    face: { left: 235, top: 235, size: 740 },
    small: require('~assets/images/kids/teller/headband/face.webp'),
  },
  bow: {
    body: require('~assets/images/kids/teller/bow/body.webp'),
    head: require('~assets/images/kids/teller/bow/head.webp'),
    nose: {
      source: require('~assets/images/kids/teller/bow/nose.webp'),
      x: 571,
      y: 483,
      size: [88, 181],
    },
    brows: [
      {
        source: require('~assets/images/kids/teller/bow/brow-left.webp'),
        x: 423,
        y: 426,
        size: [136, 75],
        middle: [490, 463],
      },
      {
        source: require('~assets/images/kids/teller/bow/brow-right.webp'),
        x: 645,
        y: 414,
        size: [133, 78],
        middle: [711, 454],
      },
    ],
    eyes: { x: [494.5, 707.5], y: 548.5, radius: [18.5, 29.5], shine: [6.5, -16.5] },
    neck: [601, 865],
    mouth: [607, 705],
    lip: '#6b3420',
    face: { left: 231, top: 205, size: 740 },
    small: require('~assets/images/kids/teller/bow/face.webp'),
  },
  curls: {
    body: require('~assets/images/kids/teller/curls/body.webp'),
    head: require('~assets/images/kids/teller/curls/head.webp'),
    nose: {
      source: require('~assets/images/kids/teller/curls/nose.webp'),
      x: 568,
      y: 444,
      size: [89, 179],
    },
    brows: [
      {
        source: require('~assets/images/kids/teller/curls/brow-left.webp'),
        x: 423,
        y: 372,
        size: [137, 90],
        middle: [491, 415],
      },
      {
        source: require('~assets/images/kids/teller/curls/brow-right.webp'),
        x: 645,
        y: 373,
        size: [132, 89],
        middle: [710, 415],
      },
    ],
    eyes: { x: [501.5, 697.5], y: 507, radius: [17.5, 30.5], shine: [6.5, -16] },
    neck: [602, 835],
    mouth: [605, 663],
    lip: '#7a3f22',
    face: { left: 230, top: 165, size: 740 },
    small: require('~assets/images/kids/teller/curls/face.webp'),
  },
} satisfies Record<string, TellerLook>

export type TellerId = keyof typeof TELLERS

const ORDER: TellerId[] = ['headband', 'bow', 'curls']

/** What a choice kept by another version of the app may not be. */
const known = (id: TellerId): TellerId => (id in TELLERS ? id : ORDER[0])

export const nextTeller = (id: TellerId) => ORDER[(ORDER.indexOf(id) + 1) % ORDER.length]

const tellerAtom = atomWithAsyncStorage<TellerId>('kidsTeller', ORDER[0])

/** The one who was chosen, for every story. */
export const useTellerChoice = () => {
  const [id, choose] = useAtom(tellerAtom)
  return [known(id), choose] as const
}
