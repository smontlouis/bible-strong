import type { ReactNode } from 'react'

export type KidsNativeBarProps = {
  /** Whether the buttons show. */
  shown: boolean
  onClose: () => void
  onReading: () => void
  children: ReactNode
}

/** Whether the system draws a story's buttons, so the story's own bar leaves them out. */
export const HAS_NATIVE_BAR = false

/** Android and the web keep the section's own buttons (KidsStoryBar). */
const KidsNativeBar = ({ children }: KidsNativeBarProps) => children

export default KidsNativeBar
