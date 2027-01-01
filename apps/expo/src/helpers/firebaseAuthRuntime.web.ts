import { deleteUser, getAuth } from 'firebase/auth'

import { firebaseApp } from './firebaseApp.web'

export const getCurrentAuthUser = () => getAuth(firebaseApp).currentUser
/** The account once the browser has given it back: after a page loads, nobody is signed in at first. */
export const getRestoredAuthUser = async () => {
  await getAuth(firebaseApp).authStateReady()
  return getCurrentAuthUser()
}
export const deleteCurrentAuthUser = async () => {
  const user = getCurrentAuthUser()
  if (user) await deleteUser(user)
}
