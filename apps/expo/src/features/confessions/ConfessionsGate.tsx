import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Loading from '~common/Loading'
import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import Text from '~common/ui/Text'
import { useConnectionStatus } from '~helpers/useConnection'
import ConfessionsPage from './components/ConfessionsPage'
import { useConfessionsQuery } from './useConfessions'

const Waiting = () => {
  const { t } = useTranslation()
  const { isError, refetch } = useConfessionsQuery()
  const offline = useConnectionStatus() === 'offline'
  return (
    <ConfessionsPage title={t('confessions.title')}>
      {isError ? (
        <Box className="gap-[16px]">
          <Text className="text-grey">
            {t(offline ? 'dailyReading.offlineContent' : 'dailyReading.downloadError')}
          </Text>
          <Button onPress={() => void refetch()}>{t('dailyReading.retry')}</Button>
        </Box>
      ) : (
        <Loading />
      )}
    </ConfessionsPage>
  )
}

/** Every page of the section goes through it: the page itself shows only once the texts are here. */
const ConfessionsGate = ({ children }: { children: ReactNode }) =>
  useConfessionsQuery().data ? children : <Waiting />

export default ConfessionsGate
