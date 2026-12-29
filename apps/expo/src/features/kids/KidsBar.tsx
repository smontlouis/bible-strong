import PageBar from '~common/PageBar'
import type { PageBarProps } from '~common/PageBar/PageBarRow'
import { PAGE_BAR_BUTTON } from '~common/PageBar/usePageBarRoom'

import { PAGE_TONES, type PageTone } from './kidsReading'
import { RoundButton } from './KidsUi'

type KidsBarProps = Omit<
  PageBarProps<'back' | 'close' | 'search' | 'letters' | 'language'>,
  'tone' | 'nested' | 'renderButton'
> & { tone?: PageTone }

/** A page of the section under its bar, in the section's own colours. */
const KidsBar = ({ tone = PAGE_TONES.cream, ...props }: KidsBarProps) => (
  <PageBar
    {...props}
    nested
    tone={{ paper: tone.paper, ink: tone.ink, dark: tone === PAGE_TONES.night }}
    renderButton={button => <RoundButton size={PAGE_BAR_BUTTON} {...button} />}
  />
)

export default KidsBar
