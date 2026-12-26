import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator } from 'react-native'
import Box from '~common/ui/Box'
import { goBackOrHome } from '~navigation/goBackOrHome'
import { KIDS } from './kidsTheme'
import { BigButton, KidsText, RoundButton } from './KidsUi'
import { HEADER_BUTTON, useKidsHeader } from './useKidsHeader'

/** While the stories come, or when they cannot be reached. */
const KidsWaiting = ({ failed, onRetry }: { failed: boolean; onRetry: () => void }) => {
  const { t } = useTranslation()
  const router = useRouter()
  const header = useKidsHeader()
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
      <Box style={header.style}>
        <RoundButton
          icon="back"
          size={HEADER_BUTTON}
          label={t('kids.back')}
          onPress={() => goBackOrHome(router)}
        />
      </Box>
    </Box>
  )
}

export default KidsWaiting
