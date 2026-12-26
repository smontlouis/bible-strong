import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Box from '~common/ui/Box'
import { goBackOrHome } from '~navigation/goBackOrHome'
import { KIDS } from './kidsTheme'
import { BigButton, KidsText, RoundButton } from './KidsUi'

/** While the stories come, or when they cannot be reached. */
const KidsWaiting = ({ failed, onRetry }: { failed: boolean; onRetry: () => void }) => {
  const { t } = useTranslation()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  return (
    <Box
      className="flex-1 items-center justify-center px-[30px] gap-[18px]"
      style={{ backgroundColor: KIDS.paper }}
    >
      {failed ? (
        <>
          <KidsText className="text-center">{t('kids.unreachable')}</KidsText>
          <BigButton label={t('kids.retry')} onPress={onRetry} />
        </>
      ) : (
        <ActivityIndicator color={KIDS.orange} />
      )}
      <RoundButton
        icon="back"
        label={t('kids.back')}
        onPress={() => goBackOrHome(router)}
        style={{ position: 'absolute', left: 14, top: insets.top + 12 }}
      />
    </Box>
  )
}

export default KidsWaiting
