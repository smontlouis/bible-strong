import React, { useEffect, useState } from 'react'
import { useTheme } from '~themes/ThemeProvider'
import * as Icon from '@expo/vector-icons'
import { useNavigation, useRouter } from 'expo-router'
import FireAuth from '~helpers/FireAuth'
import useLogin from '~helpers/useLogin'
import Button from '~common/ui/Button'
import ScrollView from '~common/ui/ScrollView'
import TextInput from '~common/ui/TextInput'
import Spacer from '~common/ui/Spacer'
import Container from '~common/ui/Container'
import Box from '~common/ui/Box'
import Header from '~common/Header'
import { toast } from '~helpers/toast'
import { useTranslation } from 'react-i18next'
const RegisterScreen = () => {
  const theme = useTheme()
  const router = useRouter()
  const navigation = useNavigation()
  const { isLogged, isSessionLost } = useLogin()
  // A lost session still shows the account: the screen stays until the reader signs in again.
  const isSignedIn = isLogged && !isSessionLost
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setLoading] = useState(false)
  const { t } = useTranslation()

  useEffect(() => {
    if (!isSignedIn) return
    // Opened from the sign-in page, it closes that page too (register -> login -> previous).
    // Opened from Strobi's page for a visitor, it closes only itself: that page becomes the
    // conversation.
    const routes = navigation.getState()?.routes ?? []
    router.dismiss(routes.at(-2)?.name === 'study-assistant' ? 1 : 2)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, router])

  const onRegister = async () => {
    if (!username || !email || !password) {
      toast(t('Veuillez remplir les champs'))
      return false
    }
    setLoading(true)
    const isStillLoading = await FireAuth.register(username, email, password)
    setLoading(isStillLoading)
  }

  return (
    <Container className="bg-canvas">
      <Header hasBackButton title={t('Créer un compte')} />
      <ScrollView backgroundColor="canvas">
        <Box className="overflow-hidden border-continuous p-[20px] web:w-full web:max-w-[500px] web:self-center">
          <TextInput
            placeholder={t('Nom')}
            leftIcon={<Icon.Feather name="user" size={20} color={theme.colors.darkGrey} />}
            onChangeText={setUsername}
          />
          <Spacer />
          <TextInput
            placeholder="Email"
            leftIcon={<Icon.Feather name="mail" size={20} color={theme.colors.darkGrey} />}
            onChangeText={setEmail}
          />
          <Spacer />
          <TextInput
            placeholder={t('Mot de passe')}
            leftIcon={<Icon.Feather name="lock" size={20} color={theme.colors.darkGrey} />}
            onChangeText={setPassword}
            secureTextEntry
          />
          <Spacer size={2} />
          <Button onPress={onRegister} isLoading={isLoading}>
            {t('Créer mon compte')}
          </Button>
        </Box>
      </ScrollView>
    </Container>
  )
}
export default RegisterScreen
