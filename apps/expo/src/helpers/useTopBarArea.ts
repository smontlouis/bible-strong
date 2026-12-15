import { useHinge, type HingeStatus } from 'expo-hinge'
import { Platform, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/**
 * An iPhone Duo open (or half open) in portrait gives a full-width top safe area of 82 pt, while
 * its status bar only holds the top right corner. Native bars rise beside it; our header rows do
 * the same. Measured on the iOS 27.3 simulator (open and half open alike): time and Wi-Fi span
 * x 549–642 of 669 and y 28–69, centred near y = 48; a device also shows its battery, so the room
 * kept is wider. A native module reading UIKit's corner-adapted safe area could replace these.
 */
/** Top of a 54 pt header row centred on the status bar. */
export const DUO_TOP_BAR_TOP = 21
export const DUO_STATUS_BAR_ROOM = 150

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
