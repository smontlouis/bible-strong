import { View } from 'react-native'

import Text from '~common/ui/Text'

import { MarkShapes } from './MarkShapes'
import type { YearGridProps } from './YearGrid'
import { MONTH_LABEL, MONTH_LABEL_SIZE } from './yearGridLayout'

/** The year of « Série » on the Web, where Skia is not loaded: the same boxes, as views. */
const YearGrid = ({
  layout,
  colors,
  labels,
  labelColor,
  radius,
  accessibilityLabel,
  monthLabels,
}: YearGridProps) => (
  <View
    style={{ width: layout.width, height: layout.height }}
    accessibilityLabel={accessibilityLabel}
  >
    <MarkShapes
      width={layout.width}
      height={layout.height}
      marks={layout.months.flatMap((month, row) =>
        month.days.map((day, index) => ({
          x: day.x,
          y: day.y,
          width: layout.cell,
          height: layout.cell,
          radius,
          color: colors[row]?.[index] ?? labelColor,
        }))
      )}
    />
    {layout.months.map((month, row) => (
      <Text
        key={month.month}
        accessibilityLabel={monthLabels[row]}
        style={{
          position: 'absolute',
          left: 0,
          width: MONTH_LABEL,
          top: month.top + layout.cell / 2 - 6,
          height: 12,
          lineHeight: 12,
          fontSize: MONTH_LABEL_SIZE,
          color: labelColor,
        }}
      >
        {labels[row]}
      </Text>
    ))}
  </View>
)

export default YearGrid
