import { View } from 'react-native'

import PageBar from '~common/PageBar'
import type { PageBarButton, PageBarProps } from '~common/PageBar/PageBarRow'
import { PAGE_BAR_BUTTON } from '~common/PageBar/usePageBarRoom'
import { MenuView } from '~common/ui/MenuView'

import { PAGE_TONES, type PageTone } from './kidsReading'
import { KidsIcon, RoundButton, roundBox, roundIconSize } from './KidsUi'

type KidsBarIcon = 'back' | 'close' | 'search' | 'letters' | 'language' | 'path' | 'list'

type KidsBarProps = Omit<PageBarProps<KidsBarIcon>, 'tone' | 'nested' | 'renderButton'> & {
  tone?: PageTone
}

const BarButton = (button: PageBarButton<KidsBarIcon>) => {
  const { icon, label, choices } = button
  if (!choices) return <RoundButton size={PAGE_BAR_BUTTON} {...button} />
  return (
    <MenuView
      accessibilityLabel={label}
      actions={choices.map(choice => ({
        id: choice.icon,
        title: choice.label,
        state: choice.selected ? 'on' : 'off',
      }))}
      renderActionIcon={({ id }) => <KidsIcon name={id as KidsBarIcon} size={18} />}
      onPressAction={({ nativeEvent: { event } }) =>
        choices.find(choice => choice.icon === event)?.onSelect()
      }
      style={{ overflow: 'visible' }}
    >
      <View style={roundBox(PAGE_BAR_BUTTON)}>
        <KidsIcon name={icon} size={roundIconSize(PAGE_BAR_BUTTON)} />
      </View>
    </MenuView>
  )
}

/** A page of the section under its bar, in the section's own colours. */
const KidsBar = ({ tone = PAGE_TONES.cream, ...props }: KidsBarProps) => (
  <PageBar
    {...props}
    nested
    tone={{ paper: tone.paper, ink: tone.ink, dark: tone === PAGE_TONES.night }}
    renderButton={button => <BarButton {...button} />}
  />
)

export default KidsBar
