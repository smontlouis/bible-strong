import { useHinge, type HingeStatus } from 'expo-hinge'
import { Platform, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/**
 * An iPhone Duo open (or half open) in portrait gives a full-width top safe area of 82 pt, while
 * its status bar only holds the top right corner. Native bars rise beside it; our header rows do
 * the same. Measured on the iOS 27.3 simulator: the time starts near x = 545 of 669, centred
 * near y = 45. A native module reading UIKit's corner-adapted safe area could replace these.
 */
export const DUO_TOP_BAR_TOP = 18
export const DUO_STATUS_BAR_ROOM = 130

export const isDuoTopBarPose = ({
  hingeStatus,
  width,
  height,
  insetTop,
}: {
  hingeStatus: HingeStatus | undefined
  width: number
  height: number
  insetTop: number
}) =>
  (hingeStatus === 'fullyOpen' || hingeStatus === 'partiallyOpen') &&
  height > width &&
  insetTop > DUO_TOP_BAR_TOP

/**
 * Where a header row at the top of the screen starts (`top`) and how much it leaves free on its
 * right for the status bar (`trailing`). Everywhere but an open iPhone Duo in portrait: the top
 * safe area, nothing on the right.
 */
export const useTopBarArea = () => {
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const hinge = useHinge()
  if (
    Platform.OS === 'ios' &&
    isDuoTopBarPose({ hingeStatus: hinge?.status, width, height, insetTop: insets.top })
  ) {
    return { top: DUO_TOP_BAR_TOP, trailing: DUO_STATUS_BAR_ROOM }
  }
  return { top: insets.top, trailing: 0 }
}
