import { deleteDoc, doc, firebaseDb, onSnapshot, setDoc } from './firebase'

type Unsubscribe = () => void

/**
 * The agreements the reader gives Strobi, one document each: `aiConsent` to send questions to
 * third-party AI providers, `personalDataConsent` to let Strobi read their own notes, highlights,
 * studies and links (2026-12-12).
 */
export type AssistantConsentDocument = 'aiConsent' | 'personalDataConsent'

// One document per account, under the account's own folder, which its owner may write
// (firestore.rules) and which deleting the account erases with the rest.
const consentRef = (account: string, document: AssistantConsentDocument) =>
  doc(firebaseDb, 'users', account, 'assistantSettings', document)

export function observeAssistantConsent(
  account: string,
  onChange: (data: unknown) => void,
  onError: (error: unknown) => void,
  document: AssistantConsentDocument = 'aiConsent'
): Unsubscribe {
  return onSnapshot(
    consentRef(account, document),
    snapshot => onChange(snapshot.exists() ? snapshot.data() : null),
    onError
  )
}

export function saveAssistantConsent(
  account: string,
  version: number,
  acceptedAt: number,
  document: AssistantConsentDocument = 'aiConsent'
) {
  return setDoc(consentRef(account, document), { version, acceptedAt })
}

export function deleteAssistantConsent(
  account: string,
  document: AssistantConsentDocument = 'aiConsent'
) {
  return deleteDoc(consentRef(account, document))
}
