import { useEffect, useEffectEvent, useState } from 'react'
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router'
import { WithoutWorkspaceHeaderInset } from '~features/app-switcher/workspaceHeaderInset'
import useLogin from '~helpers/useLogin'
import { goBackOrHome } from '~navigation/goBackOrHome'
import { usePageOverSheet } from '~navigation/sheetPresentation'
import SignInView from './SignInView'

/**
 * The page behind /login, /register and /forgot-password: one page, opened on the step its
 * address names. It closes itself once the reader is signed in.
 */
const SignInScreen = ({ start, signUp }: { start?: 'email' | 'forgot'; signUp?: boolean }) => {
  const router = useRouter()
  const isFocused = useIsFocused()
  const overSheet = usePageOverSheet()
  const { isLogged, isSessionLost } = useLogin()
  // Sent here by the onboarding: the reader asked to try Strobi.
  const { strobi } = useLocalSearchParams<{ strobi?: string }>()
  const forStrobi = strobi === '1'
  const isSignedIn = isLogged && !isSessionLost
  // Opened by a reader already signed in, the page has nothing to offer. Sent by the onboarding,
  // it leaves at once: the assistant opens by itself on the question asked there.
  const [finished, setFinished] = useState(isSignedIn)
  const closes = isSignedIn && (finished || forStrobi)

  const close = useEffectEvent(() => goBackOrHome(router))
  // Behind another page, it waits: going back would close that page instead.
  useEffect(() => {
    if (closes && isFocused) close()
  }, [closes, isFocused])

  const view = (
    <SignInView
      origin={forStrobi ? 'strobi' : 'home'}
      start={start}
      signUp={signUp}
      takesHardwareBack={isFocused}
      onDone={() => setFinished(true)}
    />
  )
  // A sheet opens away from the sidebar button of a wide workspace.
  return overSheet ? <WithoutWorkspaceHeaderInset>{view}</WithoutWorkspaceHeaderInset> : view
}

export default SignInScreen
