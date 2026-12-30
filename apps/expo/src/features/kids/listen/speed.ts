import NetInfo from '@react-native-community/netinfo'

/**
 * How fast the network is, to choose between the two versions of every voice and sound (ADR-0137).
 * What was really downloaded says it best; before that, what the device knows of its network; and
 * without either, a voice that makes the story wait.
 */

/** Bits a second. Slow under the first, fast again only over the second: it does not swing. */
const SLOW = 1_500_000
const FAST = 2_500_000
/** Under this many bytes, a download says more of the way to the server than of the network. */
const TELLING = 150_000
/** Above, it came from a cache. */
const TOO_FAST = 200_000_000
/** A reader moves, and so does the network. */
const LASTS = 5 * 60_000

type Hints = { effectiveType?: string; saveData?: boolean }

let measured: { slow: boolean; at: number } | undefined
let offline = false
let oldNetwork = false

/**
 * The downloads under way share the network: they are weighed together. The small ones that follow
 * each other are too, until they say enough.
 */
let running = 0
let since = 0
let came = 0
let took = 0

const forgetAll = () => {
  measured = undefined
  came = took = 0
}
const learn = (slow: boolean) => (measured = { slow, at: Date.now() })
const known = () => (measured && Date.now() - measured.at < LASTS ? measured.slow : undefined)

/** A download begins; what it returns is called at its end, with the bytes that came. */
export const downloading = () => {
  if (running++ === 0) since = Date.now()
  return (bytes: number) => {
    running -= 1
    came += bytes
    took += Date.now() - since
    since = Date.now()
    if (came < TELLING) return
    const speed = (came * 8000) / Math.max(1, took)
    if (speed < TOO_FAST) learn(speed < (isSlow() ? FAST : SLOW))
    came = took = 0
  }
}

/** What a voice heard while it comes brought meanwhile: it shares the network with the downloads. */
export const alsoCame = (bytes: number) => {
  if (running) came += bytes
}

/** The voice made the story wait. */
export const madeWait = () => void learn(true)

/** What the browser says of its network, where it does. Its `downlink` is often wrong at first. */
const isHintedSlow = () => {
  const { connection } = (globalThis.navigator ?? {}) as { connection?: Hints }
  if (!connection) return oldNetwork
  const { saveData, effectiveType = '4g' } = connection
  return !!saveData || effectiveType !== '4g'
}

/** Whether what is asked now is asked light. */
export const isSlow = () => known() ?? isHintedSlow()
export const isOffline = () => offline

/** Follows the network while a story can be told. */
export const watchNetwork = () => {
  let before: string | undefined
  return NetInfo.addEventListener(({ type, isConnected, details }) => {
    offline = isConnected === false
    const generation =
      type === 'cellular' && details && 'cellularGeneration' in details
        ? details.cellularGeneration
        : undefined
    oldNetwork = generation === '2g' || generation === '3g'
    // What was measured on the former network says nothing of this one.
    const network = `${type} ${generation}`
    if (before && before !== network) forgetAll()
    before = network
  })
}
