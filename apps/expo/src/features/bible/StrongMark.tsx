import { twMerge } from '~common/ui/classNames'

import { Platform } from 'react-native'
import Text from '~common/ui/Text'
const StrongMark = ({ highlighted = false }: { highlighted?: boolean }) => {
  return (
    <Text
      className={twMerge(highlighted ? 'text-link' : 'text-tertiary', 'text-[17px] font-bold')}
      // Georgia on iOS, macOS and Windows; Android has none.
      style={{ fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia' }}
    >
      S
    </Text>
  )
}

export default StrongMark
