import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

const tell = (frames: number, time: number, worst: number, late: number) =>
  console.log(
    `[conteuse] ${frames} images en ${Math.round(time)} ms, la plus longue ${Math.round(worst)} ms, ${late} en retard`
  )

/** TEMPORARY, development only: the frames of her opening, told in the terminal of Metro. */
export const useOpeningProbe = (opened: SharedValue<number>) => {
  const seen = useSharedValue({ frames: 0, time: 0, worst: 0, late: 0 })
  useFrameCallback(({ timeSincePreviousFrame }) => {
    const way = opened.get()
    const since = timeSincePreviousFrame ?? 0
    const { frames, time, worst, late } = seen.get()
    if (way > 0 && way < 1) {
      seen.set({
        frames: frames + 1,
        time: time + since,
        worst: Math.max(worst, since),
        late: late + (since > 20 ? 1 : 0),
      })
    } else if (frames > 0) {
      scheduleOnRN(tell, frames, time, worst, late)
      seen.set({ frames: 0, time: 0, worst: 0, late: 0 })
    }
  }, __DEV__)
}
