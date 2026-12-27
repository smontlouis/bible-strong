import { slicePicture } from './kidsConfig'
import KidsImage from './KidsImage'

/** A slice of the painted path; `low` is the small one, which comes first. */
const KidsSlice = ({
  index,
  y,
  height,
  low = false,
  blur,
}: {
  index: number
  y: number
  height: number
  low?: boolean
  /** How blurred it is, for what lies around the path in the apps. */
  blur?: number
}) => (
  <KidsImage
    name={slicePicture(index, low)}
    contentFit="fill"
    priority={low ? 'high' : 'normal'}
    transition={low ? 0 : 120}
    accessible={false}
    blurRadius={blur}
    // A point of overlap, so no line shows between two slices.
    style={{ position: 'absolute', left: 0, right: 0, top: y, height: height + 1 }}
  />
)

export default KidsSlice
