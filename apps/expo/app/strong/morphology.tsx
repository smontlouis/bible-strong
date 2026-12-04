import { useLocalSearchParams } from 'expo-router'

import MorphologyLegendScreen from '~features/lexique/MorphologyLegendScreen'
import { IS_FORM_SHEET } from '~helpers/constants'

// The legend of the morphology codes: `codes` (comma-separated) takes a tapped word's codes
// apart and marks them in the tables.
const MorphologyLegendRoute = () => {
  const params = useLocalSearchParams<{ codes?: string }>()
  return (
    <MorphologyLegendScreen
      codes={params.codes ? params.codes.split(',').filter(Boolean) : undefined}
      isFormSheet={IS_FORM_SHEET}
    />
  )
}

export default MorphologyLegendRoute
