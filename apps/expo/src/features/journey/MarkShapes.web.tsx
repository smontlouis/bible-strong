import Box from '~common/ui/Box'

import type { Mark } from './MarkShapes'

export type { Mark }

/** The marks on the Web, where Skia is not loaded: one view each, placed where the phone draws them. */
export const MarkShapes = ({
  width,
  height,
  marks,
}: {
  width: number
  height: number
  marks: Mark[]
}) => (
  <Box style={{ width, height }} pointerEvents="none">
    {marks.map((mark, index) => (
      <Box
        key={index}
        style={{
          position: 'absolute',
          left: mark.x,
          top: mark.y,
          width: mark.width,
          height: mark.height,
          borderRadius: mark.radius,
          backgroundColor: mark.color,
        }}
      />
    ))}
  </Box>
)
