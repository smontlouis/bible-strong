import { View } from 'react-native'

import PageBarRow, { type PageBarIcon, type PageBarProps } from './PageBarRow'

/**
 * A page read full screen, under a bar of its own: a tap on the page calls it and sends it back
 * (`shown`). The buttons are the page's on Android and the web, the system's on iOS (index.ios.tsx).
 */
const PageBar = <Icon extends PageBarIcon>({
  children,
  tone: _tone,
  ...row
}: PageBarProps<Icon>) => (
  <View style={{ flex: 1 }}>
    {children}
    <PageBarRow {...row} />
  </View>
)

export default PageBar
