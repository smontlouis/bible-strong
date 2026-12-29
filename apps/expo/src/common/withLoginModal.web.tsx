import React from 'react'
import { useTranslation } from 'react-i18next'
import useLogin from '~helpers/useLogin'
import Header from './Header'
import Login from './Login'
import Box from './ui/Box'
import Paragraph from './ui/Paragraph'
import ScrollView from './ui/ScrollView'

/**
 * Web only: without an account the page asks for one in its own place. A dialog, as on a phone,
 * would close the whole window of a reader who has other Tabs beside this one.
 */
const withLogin =
  <P extends object>(Component: React.ComponentType<P>) =>
  (props: P) => {
    const { isLogged } = useLogin()
    const { t } = useTranslation()
    if (isLogged) return <Component {...props} />
    return (
      <Box className="flex-1 bg-reverse">
        <Header hasBackButton title={t('Études')} />
        <ScrollView className="flex-1" contentContainerStyle={{ padding: 20 }}>
          <Box className="w-full max-w-[420px] self-center pt-[20px]">
            <Paragraph scaleLineHeight={-2}>
              {t('Rédigez vos études, sauvegardez-les dans le cloud.')}
            </Paragraph>
            <Paragraph className="mt-[10px] mb-[20px]" scaleLineHeight={-2}>
              {t('Rejoignez la communauté !')}
            </Paragraph>
            <Login />
          </Box>
        </ScrollView>
      </Box>
    )
  }

export default withLogin
