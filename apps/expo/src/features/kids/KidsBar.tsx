import { View } from 'react-native'

import KidsBarRow, { type KidsBarProps } from './KidsBarRow'

/** A page of the section under its buttons, which are the section's own on Android and the web. */
const KidsBar = ({ children, ...row }: KidsBarProps) => (
  <View style={{ flex: 1 }}>
    {children}
    <KidsBarRow {...row} />
  </View>
)

export default KidsBar
