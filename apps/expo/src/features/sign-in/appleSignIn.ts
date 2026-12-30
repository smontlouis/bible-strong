import { Platform } from 'react-native'
import { appleAuth } from '@invertase/react-native-apple-authentication'

/** Android has no Sign in with Apple. */
export const appleSignInAvailable =
  Platform.OS === 'ios' && Boolean(appleAuth.isSignUpButtonSupported)
