import { useState } from 'react'
import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import Text from '~common/ui/Text'
import TextInput from '~common/ui/TextInput'
import FireAuth from '~helpers/FireAuth'
import { toast } from '~helpers/toast'

/** Development builds only: opens an account from a custom token pasted here. */
const DevTokenSignIn = () => {
  const [token, setToken] = useState('')
  const [loading, setLoading] = useState(false)
  const signIn = async () => {
    if (!token.trim()) {
      toast.error('Veuillez coller un token')
      return
    }
    setLoading(true)
    setLoading(await FireAuth.loginWithCustomToken(token.trim()))
  }
  return (
    <Box className="mt-[32px] gap-[10px] border-t border-separator pt-[20px]">
      <Text className="text-dark-grey text-[12px] font-bold">🔧 DEBUG: Custom Token Login</Text>
      <TextInput
        placeholder="Coller le custom token ici"
        onChangeText={setToken}
        value={token}
        autoCapitalize="none"
      />
      <Button isLoading={loading} onPress={() => void signIn()} secondary>
        Login with Token
      </Button>
    </Box>
  )
}

export default DevTokenSignIn
