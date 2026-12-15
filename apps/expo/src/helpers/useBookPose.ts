import { useHinge, type HingeStatus } from 'expo-hinge'
import { Platform, useWindowDimensions } from 'react-native'

/**
 * A foldable half open and held like a book: the hinge runs down the middle of a landscape
 * window. expo-hinge gives no fold bounds; on the iPhone Duo the fold is the window's middle.
 */
export const isBookPose = ({
  hingeStatus,
  width,
  height,
}: {
  hingeStatus: HingeStatus | undefined
  width: number
  height: number
}) => hingeStatus === 'partiallyOpen' && width > height

/** Whether the reader turns pages like a book (iOS only for now). */
export const useBookPose = () => {
  const { width, height } = useWindowDimensions()
  const hinge = useHinge()
  return Platform.OS === 'ios' && isBookPose({ hingeStatus: hinge?.status, width, height })
}
