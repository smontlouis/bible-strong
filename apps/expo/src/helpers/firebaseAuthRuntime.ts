import { deleteUser, getAuth } from '@react-native-firebase/auth'

export const getCurrentAuthUser = () => getAuth().currentUser
/** The account is there from the start on a phone. The web has to wait for it. */
export const getRestoredAuthUser = async () => getCurrentAuthUser()
export const deleteCurrentAuthUser = async () => {
  const user = getCurrentAuthUser()
  if (user) await deleteUser(user)
}
