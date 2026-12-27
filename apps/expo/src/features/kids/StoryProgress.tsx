// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useTranslation } from 'react-i18next'

import Box from '~common/ui/Box'

import { KIDS } from './kidsTheme'

/** How far the reader is in a story, between its buttons. */
const StoryProgress = ({ page, pages }: { page: number; pages: number }) => {
  const { t } = useTranslation()
  return (
    <Box
      accessible
      accessibilityLabel={t('kids.pageOf', { page: Math.min(page + 1, pages), total: pages })}
      className="flex-1 flex-row gap-[4px] px-[10px] py-[8px] rounded-[12px]"
      style={{ backgroundColor: 'rgba(44, 32, 22, 0.6)', maxWidth: 640 }}
    >
      {Array.from({ length: pages }, (_, index) => (
        <Box
          key={index}
          className="flex-1 h-[5px] rounded-[3px]"
          style={{ backgroundColor: index <= page ? KIDS.white : 'rgba(255, 255, 255, 0.4)' }}
        />
      ))}
    </Box>
  )
}

export default StoryProgress
