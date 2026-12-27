// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useTranslation } from 'react-i18next'

import Box, { AnimatedBox } from '~common/ui/Box'

import { HAS_NATIVE_BAR } from './KidsNativeBar'
import { KIDS } from './kidsTheme'
import { RoundButton } from './KidsUi'
import { HEADER_BUTTON, useKidsHeader } from './useKidsHeader'

/** The room of a button of iOS's own, on each side of the progress. */
const NATIVE_BUTTON = 48

/** What a tap calls over a story: the way out, how far the reader is, and how the pages read. */
const KidsStoryBar = ({
  shown,
  page,
  pages,
  onClose,
  onReading,
}: {
  shown: boolean
  page: number
  pages: number
  onClose: () => void
  onReading: () => void
}) => {
  const { t } = useTranslation()
  const header = useKidsHeader()
  return (
    <AnimatedBox
      pointerEvents={shown ? 'box-none' : 'none'}
      style={[
        header.style,
        { gap: 12, opacity: shown ? 1 : 0, transitionProperty: 'opacity', transitionDuration: 200 },
      ]}
    >
      {HAS_NATIVE_BAR ? (
        <Box style={{ width: NATIVE_BUTTON }} />
      ) : (
        <RoundButton icon="close" size={HEADER_BUTTON} label={t('kids.close')} onPress={onClose} />
      )}
      <Box
        accessible
        accessibilityLabel={t('kids.pageOf', { page: Math.min(page + 1, pages), total: pages })}
        className="flex-1 flex-row gap-[4px] px-[10px] py-[8px] rounded-[12px]"
        style={{ backgroundColor: 'rgba(44, 32, 22, 0.6)' }}
      >
        {Array.from({ length: pages }, (_, index) => (
          <Box
            key={index}
            className="flex-1 h-[5px] rounded-[3px]"
            style={{ backgroundColor: index <= page ? KIDS.white : 'rgba(255, 255, 255, 0.4)' }}
          />
        ))}
      </Box>
      {HAS_NATIVE_BAR ? (
        <Box style={{ width: NATIVE_BUTTON }} />
      ) : (
        <RoundButton
          icon="letters"
          size={HEADER_BUTTON}
          label={t('kids.reading.title')}
          onPress={onReading}
        />
      )}
    </AnimatedBox>
  )
}

export default KidsStoryBar
