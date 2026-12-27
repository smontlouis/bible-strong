// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'
import Box from '~common/ui/Box'
import { coverPicture } from '../kidsConfig'
import { useKidsSheet } from '../KidsSheet'
import { KIDS } from '../kidsTheme'
import { KidsPicture, KidsText } from '../KidsUi'
import { useKidsCatalog } from '../useKidsCatalog'

/** The twelve periods of the path, to go straight to one. */
const PeriodsSheet = ({ onSelect }: { onSelect: (index: number) => void }) => {
  const { t } = useTranslation()
  const { data: catalog } = useKidsCatalog()
  const sheet = useKidsSheet()
  return (
    <Box>
      <KidsText
        accessibilityRole="header"
        face="heavy"
        size={28}
        className="pl-[20px] pr-[70px] pt-[24px] pb-[8px]"
      >
        {t('kids.goToPeriod')}
      </KidsText>
      {catalog?.periods.map((period, index) => (
        <Pressable
          key={period.title}
          accessibilityRole="button"
          onPress={() => {
            sheet.close()
            onSelect(index)
          }}
          className="flex-row items-center gap-[14px] px-[20px] py-[8px]"
        >
          <KidsPicture
            name={coverPicture(period.series[0].stories[0].id)}
            style={{ width: 58, height: 58, borderRadius: 29 }}
          />
          <Box className="flex-1">
            <KidsText face="title" size={18}>
              {period.title}
            </KidsText>
            <KidsText size={14} color={KIDS.soft}>
              {period.subtitle}
            </KidsText>
          </Box>
        </Pressable>
      ))}
    </Box>
  )
}

export default PeriodsSheet
