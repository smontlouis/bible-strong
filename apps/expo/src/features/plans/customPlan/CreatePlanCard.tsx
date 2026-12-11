import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import IconTile from '~common/ui/IconTile'
import Text from '~common/ui/Text'

/** « Créer mon plan », at the head of the reading plans. */
const CreatePlanCard = ({ className }: { className?: string }) => {
  const { t } = useTranslation()
  const router = useRouter()
  return (
    <Card className={className}>
      <Link
        onPress={() => router.push('/plan-create')}
        accessibilityRole="button"
        className="flex-row items-center gap-[14px] px-[16px] py-[14px]"
      >
        <IconTile tint="primary" size={40}>
          <FeatherIcon name="plus" size={22} color="primary" />
        </IconTile>
        <Box className="flex-1 gap-[2px]">
          <Text className="text-default font-bold text-[16px]">{t('customPlan.cta')}</Text>
          <Text className="text-grey text-[14px]">{t('customPlan.ctaDescription')}</Text>
        </Box>
        <FeatherIcon name="chevron-right" size={18} color="grey" />
      </Link>
    </Card>
  )
}

export default CreatePlanCard
