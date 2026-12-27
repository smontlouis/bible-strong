import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator } from 'react-native'
import Box from '~common/ui/Box'
import { goBackOrHome } from '~navigation/goBackOrHome'
import KidsBar from './KidsBar'
import { KIDS } from './kidsTheme'
import { BigButton, KidsText } from './KidsUi'

type WaitingProps = { failed: boolean; onRetry: () => void }

/** While the stories come, or when they cannot be reached. */
export const Waiting = ({ failed, onRetry }: WaitingProps) => {
  const { t } = useTranslation()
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
    </Box>
  )
}

/** The same for a whole page, with its way out. */
const KidsWaiting = (props: WaitingProps) => {
  const { t } = useTranslation()
  const router = useRouter()
  return (
    <KidsBar left={{ icon: 'back', label: t('kids.back'), onPress: () => goBackOrHome(router) }}>
      <Waiting {...props} />
    </KidsBar>
  )
}

export default KidsWaiting
