import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { getLanguage } from '~i18n'

import { doc, firebaseDb, setDoc } from '~helpers/firebase'
import { storage } from './storage'
import useLogin from './useLogin'

const savedKey = (uid: string) => `accountLanguage:${uid}`

type Store = {
  getString: (key: string) => string | undefined
  set: (key: string, value: string) => void
}

/**
 * Writes the interface language in the account (`users/{uid}.language`), which the mails sent to
 * the reader are written in (ADR-0125). Once per account and language on a device: a language this
 * device already wrote is not written again.
 */
export async function shareAccountLanguage(
  uid: string,
  language: string,
  write: (uid: string, language: string) => Promise<unknown>,
  store: Store = storage
): Promise<void> {
  if (store.getString(savedKey(uid)) === language) return
  await write(uid, language)
  store.set(savedKey(uid), language)
}

const writeLanguage = (uid: string, language: string) =>
  setDoc(doc(firebaseDb, 'users', uid), { language }, { merge: true })

/** Keeps the signed-in account's `language` on the language of the interface. */
export const useAccountLanguage = () => {
  const { isLogged, user } = useLogin()
  // Read again when the reader changes the language of the interface.
  const { i18n } = useTranslation()
  const uid = isLogged && user.id ? user.id : null
  const language = getLanguage()

  useEffect(() => {
    if (!uid) return
    shareAccountLanguage(uid, language, writeLanguage).catch(error =>
      console.warn('[Account] language not saved', error)
    )
  }, [uid, language, i18n.language])
}
