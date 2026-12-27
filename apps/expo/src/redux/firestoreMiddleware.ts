import { isAnyOf, Middleware } from '@reduxjs/toolkit'
import { Platform } from 'react-native'
import { appLogger } from '~helpers/agentObservability'
import { getCurrentAuthUser } from '~helpers/firebaseAuthRuntime'
import { tokenManager } from '~helpers/TokenManager'
import {
  firestoreSyncOutbox,
  runFirestoreSyncIntentsSerialized,
  setFirestoreSyncOutboxAccountCheck,
  type FirestoreSyncIntent,
} from '~helpers/firestoreSyncOutbox'

// Import action creators from user.ts
import {
  importData,
  receiveLiveUpdates,
  setDailyMeditation,
  onUserLogout,
  resetCompareVersion,
  saveAllLogsAsSeen,
  toggleCompareVersion,
  type ImportDataPayload,
} from './modules/user'

// Import action creators from sub-modules
import {
  addBookmarkAction,
  moveBookmark,
  removeBookmark,
  updateBookmark,
} from './modules/user/bookmarks'
import { addCustomColor, deleteCustomColor, updateCustomColor } from './modules/user/customColors'
import {
  addHighlightAction,
  changeHighlightColor,
  removeHighlight,
} from './modules/user/highlights'
import { addLinkAction, deleteLink, updateLink } from './modules/user/links'
import { addNoteAction, deleteNote } from './modules/user/notes'
import {
  addStudyRelationAction,
  attachNoteToVerseAction,
  deleteStudyRelation,
  updateStudyRelation,
} from './modules/user/studyRelations'
import {
  addWordAnnotationAction,
  changeWordAnnotationColorAction,
  changeWordAnnotationTypeAction,
  realignWordAnnotationsAction,
  removeWordAnnotationAction,
  removeWordAnnotationsInRangeAction,
  updateWordAnnotationAction,
} from './modules/user/wordAnnotations'
import {
  changeColor,
  decreaseSettingsFontSizeScale,
  increaseSettingsFontSizeScale,
  isSyncedDefaultBibleVersionAction,
  setDefaultColorName,
  setDefaultColorType,
  setDefaultStrongBibleVersion,
  setSettingsAlignContent,
  setSettingsCommentaires,
  setSettingsInlineCommentaries,
  setSettingsInlineCommentariesEnabled,
  setSettingsCommentarySelection,
  reorderSettingsCommentarySelection,
  setSettingsContextualInformationDisplay,
  setSettingsLineHeight,
  setSettingsLinksDisplay,
  setSettingsNotesDisplay,
  setSettingsPreferredColorScheme,
  setSettingsPreferredDarkTheme,
  setSettingsPreferredLightTheme,
  setSettingsPress,
  setSettingsRedWordsDisplay,
  setSettingsCardCollection,
  setReadingModeSettings,
  setSettingsBookIntroductions,
  setSettingsFooterAudio,
  setFavoriteBibleVersions,
  setExpandedBibleVersionSections,
  setHiddenBibleVersionSections,
  setSettingsRelationsDisplay,
  setSettingsTagsDisplay,
  setSettingsTextDisplay,
  toggleSettingsShareLineBreaks,
  toggleSettingsShareQuotes,
  toggleSettingsShareVerseNumbers,
} from './modules/user/settings'
import {
  deleteStudy,
  isLocalOnlyStudyAction,
  publishStudyAction,
  updateStudy,
} from './modules/user/studies'
import { addTag, removeTag, toggleTagEntity, updateTag } from './modules/user/tags'

import { diff } from '~helpers/deep-obj'
import { toast } from '~helpers/toast'
import { migrateImportedDataToSubcollections } from '~helpers/firestoreMigration'
import {
  isAccountMigrationOutgoingOnlyFor,
  isAccountMigrationWriteAllowedFor,
  setAccountMigrationWriteScope,
} from '~state/migration'
import {
  recordAccountMigrationDeletedDocuments,
  recordAccountMigrationPreferredDocuments,
} from '../migrations/accountMigrationMutationJournal'
import {
  batchWriteSubcollection,
  SUBCOLLECTION_NAMES,
  type BatchChanges,
  type SubcollectionData,
  type SubcollectionDocument,
  type SubcollectionName,
} from '~helpers/firestoreSubcollections'
import i18n from '~i18n'
import { RootState } from '~redux/modules/reducer'
import { deleteDoc, deleteField, doc, firebaseDb, setDoc } from '../helpers/firebase'
import {
  fetchPlan,
  markAsRead,
  markEntitySliceAsRead,
  markEntitySliceAsUnread,
  addCustomPlan,
  removePlan,
  resetPlan,
  startPlan,
  setPlanReminder,
} from './modules/plan'
import { collectCard, parseCollectedCards, resetCards } from './modules/cards'
import { getMissingKidsStories, readKidsStory } from './modules/kids'
import {
  clearActivityJournal,
  recordActivity,
  recordElsewhere,
  recordFirstDate,
} from './modules/activity'
import {
  getActivityEntryWrite,
  getElsewhereWrites,
  getFirstDateWrite,
  getJournalDate,
  getJournalYear,
} from '~features/reading-journal/journalModel'
import { canonicalizeImportedDataForFirestore } from './firestoreImportDataCanonicalization'
import { buildCompareSettingsWrite } from './compareSelectionSync'
import { createStudySyncIntent } from './studySyncIntent'
import {
  groupUserBibleSyncOperations,
  planBookmarkSync,
  planHighlightSync,
  planLinkSync,
  planNoteSync,
  planStudyRelationSync,
  planTagSync,
  planToggleTagEntitySync,
  planWordAnnotationSync,
  type UserBibleSyncOperation,
} from './userBibleSyncPlan'

type SyncRecord = Record<string, unknown>
type BibleSyncCollection = Exclude<SubcollectionName, 'tabGroups'>
type BibleSyncData = Partial<Record<BibleSyncCollection, SubcollectionData>>
type SyncDiffState = {
  user: {
    bible: BibleSyncData & {
      studies?: SyncRecord
      settings?: unknown
    }
  }
}

// The queue replays an account's writes only while that account is signed in, as writes here do.
setFirestoreSyncOutboxAccountCheck(userId => getCurrentAuthUser()?.uid === userId)

const enqueueSyncIntents = (userId: string, intents: FirestoreSyncIntent[]) => {
  intents.forEach(intent => firestoreSyncOutbox.enqueue(userId, intent))
}

// Behind any write of the same targets still in flight, so an older failure cannot queue over it.
const queueSyncIntents = (userId: string, intents: FirestoreSyncIntent[]) =>
  runFirestoreSyncIntentsSerialized(userId, intents, async () =>
    enqueueSyncIntents(userId, intents)
  )

const executeUserBibleSyncOperation = async ({
  operation,
  userId,
  diffBible,
  bible,
  deleteMarker,
}: {
  operation: UserBibleSyncOperation
  userId: string
  diffBible: BibleSyncData
  bible: RootState['user']['bible']
  deleteMarker: unknown
}) => {
  if (operation.type === 'relations') {
    await syncRelationCollections(userId, diffBible, bible, deleteMarker)
    return
  }

  await syncSubcollectionChanges(
    userId,
    operation.collection,
    diffBible[operation.collection],
    bible[operation.collection] as SubcollectionData | undefined,
    deleteMarker
  )
}

const executeUserBibleSyncOperationGroups = async ({
  operations,
  userId,
  diffBible,
  bible,
  deleteMarker,
  state,
  queueOnly,
}: {
  operations: UserBibleSyncOperation[]
  userId: string
  diffBible: BibleSyncData
  bible: RootState['user']['bible']
  deleteMarker: unknown
  state: RootState
  queueOnly: boolean
}) => {
  for (const group of groupUserBibleSyncOperations(operations)) {
    const fallbackIntents = group.operations.flatMap(operation =>
      createOutboxIntentsForUserBibleOperation({
        operation,
        diffBible,
        bible,
        deleteMarker,
      })
    )
    if (queueOnly) {
      await queueSyncIntents(userId, fallbackIntents)
      continue
    }
    await handleSyncWithRetry(
      async () => {
        for (const operation of group.operations) {
          await executeUserBibleSyncOperation({
            operation,
            userId,
            diffBible,
            bible,
            deleteMarker,
          })
        }
      },
      userId,
      group.actionName,
      state,
      () => enqueueSyncIntents(userId, fallbackIntents),
      fallbackIntents
    )
  }
}

const isRecord = (value: unknown): value is SyncRecord =>
  !!value && typeof value === 'object' && !Array.isArray(value)

const isFirestoreSentinel = (value: unknown): boolean =>
  isRecord(value) && ('_methodName' in value || typeof value.isEqual === 'function')

const getErrorCode = (error: unknown): string | undefined => {
  if (isRecord(error) && 'code' in error) {
    return String(error.code)
  }
  return undefined
}

const getRecordTitle = (value: unknown): string =>
  isRecord(value) && typeof value.title === 'string' ? value.title : 'unknown'

export const removeUndefinedVariables = <T>(obj: T): T => JSON.parse(JSON.stringify(obj)) as T // Remove undefined variables

/**
 * Nettoie un objet pour Firestore en supprimant les valeurs undefined/null
 * tout en préservant les sentinels Firestore (comme deleteField())
 * Retourne null (jamais undefined) pour éviter les erreurs Firestore
 */
export const cleanForFirestore = (obj: unknown): unknown => {
  if (obj === undefined) return null
  if (obj === null) return null
  if (typeof obj !== 'object') return obj

  // Préserver les sentinels Firestore (comme deleteField())
  // Les sentinels ont une propriété _methodName ou isEqual
  if (isFirestoreSentinel(obj)) return obj

  if (Array.isArray(obj)) {
    return obj.map(cleanForFirestore).filter(v => v !== undefined && v !== null)
  }

  const result: SyncRecord = {}
  for (const key of Object.keys(obj)) {
    const value = cleanForFirestore((obj as SyncRecord)[key])
    if (value !== undefined && value !== null) {
      result[key] = value
    }
  }
  return Object.keys(result).length > 0 ? result : null
}

/**
 * Détecte les changements dans une sous-collection à partir du diff
 * Retourne les éléments ajoutés/modifiés et supprimés
 */
function extractSubcollectionChanges(diffData: unknown, deleteMarker: unknown): BatchChanges {
  const changes: BatchChanges = {
    set: {},
    delete: [],
  }

  if (!diffData) return changes

  if (!isRecord(diffData)) return changes

  for (const [id, value] of Object.entries(diffData)) {
    if (value === deleteMarker) {
      // Élément supprimé
      changes.delete.push(id)
    } else if (value && typeof value === 'object') {
      // Élément ajouté ou modifié
      changes.set[id] = value as SubcollectionDocument
    }
  }

  return changes
}

const createSubcollectionOutboxIntent = (
  collection: BibleSyncCollection,
  diffData: unknown,
  fullData: SubcollectionData | undefined,
  deleteMarker: unknown
): FirestoreSyncIntent[] => {
  const changes = extractSubcollectionChanges(diffData, deleteMarker)
  const set = Object.keys(changes.set).reduce<Record<string, SyncRecord>>((result, id) => {
    const document = fullData?.[id]
    if (document) result[id] = removeUndefinedVariables(document)
    return result
  }, {})
  if (Object.keys(set).length === 0 && changes.delete.length === 0) return []
  return [{ kind: 'subcollection', collection, set, delete: changes.delete }]
}

const createOutboxIntentsForUserBibleOperation = ({
  operation,
  diffBible,
  bible,
  deleteMarker,
}: {
  operation: UserBibleSyncOperation
  diffBible: BibleSyncData
  bible: RootState['user']['bible']
  deleteMarker: unknown
}): FirestoreSyncIntent[] => {
  const collections: BibleSyncCollection[] =
    operation.type === 'relations'
      ? ['relations', 'relationIndex', 'relationPairs']
      : [operation.collection]

  return collections.flatMap(collection =>
    createSubcollectionOutboxIntent(
      collection,
      diffBible[collection],
      bible[collection] as SubcollectionData | undefined,
      deleteMarker
    )
  )
}

/**
 * Synchronise les changements d'une sous-collection vers Firestore
 */
async function syncSubcollectionChanges(
  userId: string,
  collection: SubcollectionName,
  diffData: unknown,
  fullData: SubcollectionData | undefined,
  deleteMarker: unknown
): Promise<void> {
  const changes = extractSubcollectionChanges(diffData, deleteMarker)

  // Pour les modifications, on a besoin des données complètes car le diff ne contient que les champs modifiés
  for (const id of Object.keys(changes.set)) {
    if (fullData && fullData[id]) {
      changes.set[id] = removeUndefinedVariables(fullData[id])

      // For bookmarks: explicitly delete verse field if not present (chapter-level bookmark)
      // This prevents old verse values from persisting due to merge: true
      if (collection === 'bookmarks' && fullData[id].verse === undefined) {
        changes.set[id].verse = deleteMarker
      }
    }
  }

  const totalOps = Object.keys(changes.set).length + changes.delete.length

  if (totalOps === 0) return

  console.log(
    `[Sync] Syncing ${collection}: ${Object.keys(changes.set).length} set, ${changes.delete.length} delete`
  )

  // Utiliser batch pour efficacité
  await batchWriteSubcollection(userId, collection, changes)
}

async function syncRelationCollections(
  userId: string,
  diffBible: BibleSyncData,
  bible: RootState['user']['bible'],
  deleteMarker: unknown
): Promise<void> {
  await syncSubcollectionChanges(
    userId,
    'relations',
    diffBible.relations,
    bible.relations,
    deleteMarker
  )
  await syncSubcollectionChanges(
    userId,
    'relationIndex',
    diffBible.relationIndex,
    bible.relationIndex,
    deleteMarker
  )
  await syncSubcollectionChanges(
    userId,
    'relationPairs',
    diffBible.relationPairs,
    bible.relationPairs,
    deleteMarker
  )
}

/**
 * Gère les erreurs de sync avec retry sur permission-denied
 */
async function handleSyncWithRetry(
  operation: () => Promise<void>,
  userId: string,
  actionName: string,
  state: RootState,
  onFinalFailure?: () => void,
  serializationIntents: FirestoreSyncIntent[] = []
): Promise<boolean> {
  return runFirestoreSyncIntentsSerialized(userId, serializationIntents, async () => {
    const supersedePending = () => {
      serializationIntents.forEach(intent => firestoreSyncOutbox.supersedePending(userId, intent))
    }
    try {
      await operation()
      supersedePending()
      return true
    } catch (error) {
      console.error(`[Sync] ${actionName} failed:`, error)
      const errorCode = getErrorCode(error)

      // SAFETY NET: Si permission-denied, tente un refresh manuel du token
      if (errorCode === 'permission-denied') {
        console.warn('[Sync] Permission denied detected, attempting manual token refresh...')

        const refreshed = await tokenManager.tryRefresh()

        if (refreshed) {
          try {
            await operation()
            supersedePending()
            console.log('[Sync] Retry succeeded after token refresh')
            return true
          } catch (retryError) {
            console.error('[Sync] Retry failed after token refresh:', retryError)
            appLogger.captureError(
              'sync',
              'firestore.retry_after_token_refresh_failed',
              retryError,
              {
                action: actionName,
                originalErrorCode: errorCode,
              }
            )
          }
        }
      }

      appLogger.captureError('sync', 'firestore.operation_failed', error, {
        action: actionName,
        errorCode,
      })

      // SAFETY: Créer un backup immédiat en cas d'erreur de sync
      if (Platform.OS !== 'web') {
        void import('~helpers/AutoBackupManager').then(({ autoBackupManager }) =>
          autoBackupManager.createBackupNow(state, 'sync_error').catch(backupError => {
            console.error('[AutoBackup] Failed to create error backup:', backupError)
            appLogger.captureError('sync', 'sync_error.backup_failed', backupError, {
              action: actionName,
            })
          })
        )
      }

      onFinalFailure?.()
      toast.error(i18n.t('app.syncError'))
      return false
    }
  })
}

// RTK Matchers for action grouping
// Every action that changes `ongoingPlans` belongs here: the account copy replaces the local one
// at the next live update or sign-in, so progress left out of it is lost (#589).
const isPlanAction = isAnyOf(
  addCustomPlan,
  removePlan,
  fetchPlan.fulfilled,
  resetPlan,
  markAsRead,
  markEntitySliceAsRead,
  markEntitySliceAsUnread,
  startPlan,
  setPlanReminder
)

const isSettingsAction = isAnyOf(
  setDailyMeditation,
  setSettingsAlignContent,
  setSettingsLineHeight,
  increaseSettingsFontSizeScale,
  decreaseSettingsFontSizeScale,
  setSettingsTextDisplay,
  setSettingsPreferredDarkTheme,
  setSettingsPreferredLightTheme,
  setSettingsPreferredColorScheme,
  setSettingsPress,
  setSettingsNotesDisplay,
  setSettingsLinksDisplay,
  setSettingsRelationsDisplay,
  setSettingsTagsDisplay,
  setSettingsCommentaires,
  setSettingsInlineCommentaries,
  setSettingsInlineCommentariesEnabled,
  setSettingsCommentarySelection,
  reorderSettingsCommentarySelection,
  setSettingsContextualInformationDisplay,
  changeColor,
  toggleCompareVersion,
  resetCompareVersion,
  toggleSettingsShareLineBreaks,
  toggleSettingsShareQuotes,
  toggleSettingsShareVerseNumbers,
  saveAllLogsAsSeen,
  setDefaultColorName,
  setDefaultColorType,
  isSyncedDefaultBibleVersionAction,
  setDefaultStrongBibleVersion,
  setSettingsRedWordsDisplay,
  setSettingsCardCollection,
  setReadingModeSettings,
  setSettingsBookIntroductions,
  setSettingsFooterAudio,
  setFavoriteBibleVersions,
  setExpandedBibleVersionSections,
  setHiddenBibleVersionSections
)

const isCustomColorAction = isAnyOf(addCustomColor, updateCustomColor, deleteCustomColor)

const isBookmarkAction = isAnyOf(addBookmarkAction, removeBookmark, updateBookmark, moveBookmark)

const isNoteAction = isAnyOf(addNoteAction, deleteNote)

const isLinkAction = isAnyOf(addLinkAction, updateLink, deleteLink)

const isStudyRelationAction = isAnyOf(
  addStudyRelationAction,
  attachNoteToVerseAction,
  updateStudyRelation,
  deleteStudyRelation
)

const isHighlightAction = isAnyOf(addHighlightAction, removeHighlight, changeHighlightColor)

const isWordAnnotationAction = isAnyOf(
  addWordAnnotationAction,
  updateWordAnnotationAction,
  removeWordAnnotationAction,
  removeWordAnnotationsInRangeAction,
  changeWordAnnotationColorAction,
  changeWordAnnotationTypeAction,
  realignWordAnnotationsAction
)

const isTagAction = isAnyOf(addTag, removeTag, updateTag)

const isStudyUpdateAction = isAnyOf(updateStudy, publishStudyAction)

const firestoreMiddleware: Middleware = store => next => async action => {
  // Early return for logout - prevent race conditions with app lifecycle
  if (onUserLogout.match(action)) {
    setAccountMigrationWriteScope()
    return next(action)
  }

  const oldState = store.getState()
  const result = next(action)
  const state = store.getState() as RootState

  // Writes belong to the account the store shows. Check it before the expensive diff.
  const userId = state.user.id
  if (!userId) {
    return result
  }

  // Firebase holds another account, or none (session lost, or not restored yet): the rules would
  // refuse the write, so the same intents wait in the queue until this account signs in again.
  const queueOnly = getCurrentAuthUser()?.uid !== userId
  if (!queueOnly && !isAccountMigrationWriteAllowedFor(userId)) {
    return result
  }

  const deleteMarker = deleteField()
  const diffState = diff(oldState, state, deleteMarker) as SyncDiffState

  const { user, plan } = state
  const userDocRef = doc(firebaseDb, 'users', userId)

  /** Writes now, or queues the same intents while this account is not signed in. */
  const syncIntents = (
    actionName: string,
    intents: FirestoreSyncIntent[],
    write: () => Promise<unknown>
  ): Promise<unknown> =>
    queueOnly
      ? queueSyncIntents(userId, intents)
      : handleSyncWithRetry(
          async () => {
            await write()
          },
          userId,
          actionName,
          state,
          () => enqueueSyncIntents(userId, intents),
          intents
        )

  // Queued edits are journaled as before a migration check, which this account runs (from the
  // server) once signed in again: a migration found then keeps them.
  if (queueOnly || isAccountMigrationOutgoingOnlyFor(userId)) {
    const previousBible = oldState.user.bible as unknown as Record<
      string,
      Record<string, unknown> | undefined
    >
    const currentBible = state.user.bible as unknown as Record<
      string,
      Record<string, unknown> | undefined
    >
    SUBCOLLECTION_NAMES.forEach(collection => {
      if (collection === 'tabGroups') return
      const currentIds = new Set(Object.keys(currentBible[collection] ?? {}))
      const preferredIds = Object.keys(currentBible[collection] ?? {}).filter(
        documentId =>
          previousBible[collection]?.[documentId] !== currentBible[collection]?.[documentId]
      )
      const deletedIds = Object.keys(previousBible[collection] ?? {}).filter(
        documentId => !currentIds.has(documentId)
      )
      recordAccountMigrationPreferredDocuments(userId, collection, preferredIds)
      recordAccountMigrationDeletedDocuments(userId, collection, deletedIds)
    })
  }

  // Schedule un backup automatique après chaque changement (debounced 30s)
  if (Platform.OS !== 'web') {
    void import('~helpers/AutoBackupManager').then(({ autoBackupManager }) =>
      autoBackupManager.scheduleBackup(state)
    )
  }

  // ========== PLAN SYNC ==========
  if (isPlanAction(action)) {
    if (oldState.plan.ongoingPlans === plan.ongoingPlans) return result
    const data = { plan: removeUndefinedVariables(plan.ongoingPlans) }
    const intent: FirestoreSyncIntent = {
      kind: 'document-set',
      path: ['users', userId],
      data,
      merge: true,
    }
    await syncIntents('plan_sync', [intent], () => setDoc(userDocRef, data, { merge: true }))
    return result
  }

  // ========== CARDS SYNC (ADR-0090) ==========
  // One entry per write, merged into the `cards` map: two installs keep each other's cards. The
  // map is written as an object, never as a dotted field path, since card identities hold `@`
  // and `.`.
  if (collectCard.match(action)) {
    const { id } = action.payload
    const collectedAt = state.cards.collected[id]
    if (collectedAt === undefined || oldState.cards.collected[id] === collectedAt) return result
    const data = { cards: { [id]: collectedAt } }
    const intent: FirestoreSyncIntent = {
      kind: 'document-set',
      path: ['users', userId],
      data,
      merge: true,
    }
    await syncIntents('cards_sync', [intent], () => setDoc(userDocRef, data, { merge: true }))
    return result
  }
  // The emptied collection replaces the whole map, so that the other devices empty theirs.
  if (resetCards.match(action)) {
    const data = { cards: {} }
    const intent: FirestoreSyncIntent = {
      kind: 'document-set',
      path: ['users', userId],
      data,
      merge: true,
      mergeFields: ['cards'],
    }
    await syncIntents('cards_reset', [intent], () =>
      setDoc(userDocRef, data, { mergeFields: ['cards'] })
    )
    return result
  }

  // ========== CHILDREN'S STORIES SYNC ==========
  // A story read, or those the account does not know when its document comes (read before signing
  // in). Merged into the `kidsStories` map: two installs keep each other's.
  const readStories = readKidsStory.match(action)
    ? getMissingKidsStories(state.kids.read, oldState.kids.read)
    : receiveLiveUpdates.match(action) && action.payload.remoteUserData.id === userId
      ? getMissingKidsStories(state.kids.read, action.payload.remoteUserData.kidsStories)
      : undefined
  if (readStories) {
    const data = { kidsStories: readStories }
    const intent: FirestoreSyncIntent = {
      kind: 'document-set',
      path: ['users', userId],
      data,
      merge: true,
    }
    await syncIntents('kids_sync', [intent], () => setDoc(userDocRef, data, { merge: true }))
    return result
  }

  // ========== READING JOURNAL SYNC (ADR-0128) ==========
  // The flags a new entry adds, merged into the document of its year: two devices, or a write
  // replayed by the queue, never take anything away.
  if (recordActivity.match(action)) {
    const yearId = getJournalYear(action.payload.date)
    const data = getActivityEntryWrite(oldState.activity.journal[yearId], action.payload)
    if (!data || state.activity.journal === oldState.activity.journal) return result
    const path = ['users', userId, 'activity', yearId]
    const intent: FirestoreSyncIntent = { kind: 'document-set', path, data, merge: true }
    await syncIntents('activity_sync', [intent], () =>
      setDoc(doc(firebaseDb, path.join('/')), data, { merge: true })
    )
    return result
  }

  // A first date (« Approfondir », a level reached) goes to the same document, as a merge too.
  if (recordFirstDate.match(action)) {
    const { field, key, date } = action.payload
    const yearId = action.payload.year ?? getJournalYear(date)
    const data = getFirstDateWrite(oldState.activity.journal[yearId], field, key, date)
    if (!data || state.activity.journal === oldState.activity.journal) return result
    const path = ['users', userId, 'activity', yearId]
    const intent: FirestoreSyncIntent = { kind: 'document-set', path, data, merge: true }
    await syncIntents('activity_sync', [intent], () =>
      setDoc(doc(firebaseDb, path.join('/')), data, { merge: true })
    )
    return result
  }

  // Chapters read outside the app: each mark goes to the document of its year, as a merge.
  if (recordElsewhere.match(action)) {
    const { changes, at } = action.payload
    const writes = Object.entries(getElsewhereWrites(oldState.activity.journal, changes, at)).map(
      ([yearId, data]) => ({ path: ['users', userId, 'activity', yearId], data })
    )
    if (!writes.length) return result
    const intents: FirestoreSyncIntent[] = writes.map(({ path, data }) => ({
      kind: 'document-set',
      path,
      data,
      merge: true,
    }))
    await syncIntents('activity_sync', intents, () =>
      Promise.all(
        writes.map(({ path, data }) =>
          setDoc(doc(firebaseDb, path.join('/')), data, { merge: true })
        )
      )
    )
    return result
  }

  // Emptying the journal replaces the document of every year the device knew, and of this year,
  // by the time it was emptied: the reader's other devices then drop their copy instead of
  // writing it back.
  if (clearActivityJournal.match(action)) {
    const years = new Set([
      ...Object.keys(oldState.activity.journal),
      getJournalYear(getJournalDate(new Date())),
    ])
    const data = { clearedAt: new Date().toISOString() }
    const paths = [...years].map(yearId => ['users', userId, 'activity', yearId])
    const intents: FirestoreSyncIntent[] = paths.map(path => ({
      kind: 'document-set',
      path,
      data,
      merge: false,
    }))
    await syncIntents('activity_clear', intents, () =>
      Promise.all(paths.map(path => setDoc(doc(firebaseDb, path.join('/')), data)))
    )
    return result
  }

  // ========== SETTINGS SYNC (reste dans le document user) ==========
  if (isSettingsAction(action)) {
    const comparisonWrite =
      toggleCompareVersion.match(action) || resetCompareVersion.match(action)
        ? buildCompareSettingsWrite(state.user.bible.settings)
        : undefined
    if (!comparisonWrite && !diffState?.user?.bible?.settings) return result

    // The generic deep diff represents arrays as numeric-keyed objects. Send the
    // complete ordered selection so Firestore persists an actual array.
    const isCommentarySelectionAction =
      setSettingsInlineCommentaries.match(action) ||
      setSettingsInlineCommentariesEnabled.match(action) ||
      setSettingsCommentarySelection.match(action) ||
      reorderSettingsCommentarySelection.match(action)
    const settingsUpdate = isCommentarySelectionAction
      ? {
          commentarySelection: state.user.bible.settings.commentarySelection,
          inlineCommentaries: state.user.bible.settings.inlineCommentaries ?? [],
          inlineCommentariesEnabled: state.user.bible.settings.inlineCommentariesEnabled,
        }
      : setFavoriteBibleVersions.match(action)
        ? { favoriteBibleVersions: state.user.bible.settings.favoriteBibleVersions ?? [] }
        : setExpandedBibleVersionSections.match(action)
          ? {
              expandedBibleVersionSections:
                state.user.bible.settings.expandedBibleVersionSections ?? [],
            }
          : setHiddenBibleVersionSections.match(action)
            ? {
                hiddenBibleVersionSections:
                  state.user.bible.settings.hiddenBibleVersionSections ?? [],
              }
            : diffState?.user?.bible?.settings
    // Empty compare maps are intentional clears, not missing values to strip.
    // Null is an intentional return to the standalone verse, not an empty value to discard.
    const cleanedSettings = setDailyMeditation.match(action)
      ? { dailyMeditationId: state.user.bible.settings.dailyMeditationId ?? null }
      : (comparisonWrite?.settings ?? cleanForFirestore(settingsUpdate))
    const mergeFields = comparisonWrite?.mergeFields

    // Ne pas sync si le résultat est vide/null (évite les erreurs Firestore)
    if (!cleanedSettings) return result

    const data = { bible: { settings: cleanedSettings as SyncRecord } }
    const intent: FirestoreSyncIntent = {
      kind: 'document-set',
      path: ['users', userId],
      data,
      merge: true,
      ...(mergeFields ? { mergeFields } : {}),
    }
    await syncIntents('settings_sync', [intent], () =>
      setDoc(userDocRef, data, mergeFields ? { mergeFields } : { merge: true })
    )
    return result
  }

  // ========== CUSTOM HIGHLIGHT COLORS SYNC ==========
  if (isCustomColorAction(action)) {
    const customHighlightColors = state.user.bible.settings.customHighlightColors ?? []
    const data = {
      bible: {
        settings: {
          customHighlightColors: removeUndefinedVariables(customHighlightColors),
        },
      },
    }
    const intent: FirestoreSyncIntent = {
      kind: 'document-set',
      path: ['users', userId],
      data,
      merge: true,
    }

    await syncIntents('custom_colors_sync', [intent], () =>
      setDoc(userDocRef, data, { merge: true })
    )
    return result
  }

  // ========== BOOKMARKS SYNC (sous-collection) ==========
  if (isBookmarkAction(action)) {
    const operations = planBookmarkSync(diffState?.user?.bible ?? {})
    if (!operations.length) return result

    await executeUserBibleSyncOperationGroups({
      operations,
      userId,
      diffBible: diffState.user.bible,
      bible: user.bible,
      deleteMarker,
      state,
      queueOnly,
    })
    return result
  }

  // ========== NOTES SYNC (sous-collection) ==========
  if (isNoteAction(action)) {
    const operations = planNoteSync(diffState?.user?.bible ?? {})
    if (!operations.length) return result

    await executeUserBibleSyncOperationGroups({
      operations,
      userId,
      diffBible: diffState.user.bible,
      bible: user.bible,
      deleteMarker,
      state,
      queueOnly,
    })
    return result
  }

  // ========== LINKS SYNC (sous-collection) ==========
  if (isLinkAction(action)) {
    const operations = planLinkSync(diffState?.user?.bible ?? {})
    if (!operations.length) return result

    await executeUserBibleSyncOperationGroups({
      operations,
      userId,
      diffBible: diffState.user.bible,
      bible: user.bible,
      deleteMarker,
      state,
      queueOnly,
    })
    return result
  }

  // ========== RELATIONS SYNC (sous-collections) ==========
  if (isStudyRelationAction(action)) {
    const operations = planStudyRelationSync(diffState?.user?.bible ?? {})
    if (!operations.length) return result

    await executeUserBibleSyncOperationGroups({
      operations,
      userId,
      diffBible: diffState.user.bible,
      bible: user.bible,
      deleteMarker,
      state,
      queueOnly,
    })
    return result
  }

  // ========== HIGHLIGHTS SYNC (sous-collection) ==========
  if (isHighlightAction(action)) {
    const operations = planHighlightSync(diffState?.user?.bible ?? {})
    if (!operations.length) return result

    await executeUserBibleSyncOperationGroups({
      operations,
      userId,
      diffBible: diffState.user.bible,
      bible: user.bible,
      deleteMarker,
      state,
      queueOnly,
    })
    return result
  }

  // ========== WORD ANNOTATIONS SYNC (sous-collection) ==========
  if (isWordAnnotationAction(action)) {
    const operations = planWordAnnotationSync(diffState?.user?.bible ?? {})
    if (!operations.length) return result

    await executeUserBibleSyncOperationGroups({
      operations,
      userId,
      diffBible: diffState.user.bible,
      bible: user.bible,
      deleteMarker,
      state,
      queueOnly,
    })
    return result
  }

  // ========== TAGS SYNC (sous-collection) ==========
  if (isTagAction(action)) {
    const operations = planTagSync(diffState?.user?.bible ?? {})
    if (!operations.length) return result

    await executeUserBibleSyncOperationGroups({
      operations,
      userId,
      diffBible: diffState.user.bible,
      bible: user.bible,
      deleteMarker,
      state,
      queueOnly,
    })
    return result
  }

  // ========== TOGGLE TAG ENTITY (modifie tag ET entity) ==========
  if (toggleTagEntity.match(action)) {
    if (!diffState?.user?.bible) return result

    for (const operation of planToggleTagEntitySync(diffState.user.bible, SUBCOLLECTION_NAMES)) {
      const fallbackIntents = createOutboxIntentsForUserBibleOperation({
        operation,
        diffBible: diffState.user.bible,
        bible: user.bible,
        deleteMarker,
      })
      if (queueOnly) {
        await queueSyncIntents(userId, fallbackIntents)
        continue
      }
      await handleSyncWithRetry(
        async () => {
          await executeUserBibleSyncOperation({
            operation,
            userId,
            diffBible: diffState.user.bible,
            bible: user.bible,
            deleteMarker,
          })
        },
        userId,
        operation.actionName,
        state,
        () => enqueueSyncIntents(userId, fallbackIntents),
        fallbackIntents
      )
    }
    return result
  }

  // ========== STUDIES SYNC (collection séparée) ==========
  if (isStudyUpdateAction(action)) {
    if (isLocalOnlyStudyAction(action)) return result
    if (!diffState?.user?.bible?.studies) return result

    const { studies } = diffState.user.bible

    try {
      await Promise.all(
        Object.entries(studies).map(async ([studyId, obj]) => {
          const studyDocRef = doc(firebaseDb, 'studies', studyId)
          const intent = createStudySyncIntent({
            studyId,
            changes: obj,
            study: state.user.bible.studies[studyId],
            userId,
          })

          // Already refused by the server, or not signed in as this account: the edit joins the
          // queued write, without a new refusal.
          if (queueOnly || firestoreSyncOutbox.isParked(userId, intent)) {
            await queueSyncIntents(userId, [intent])
            return
          }

          try {
            await runFirestoreSyncIntentsSerialized(userId, [intent], async () => {
              try {
                await setDoc(studyDocRef, intent.data, { merge: true })
                firestoreSyncOutbox.supersedePending(userId, intent)
              } catch (error) {
                firestoreSyncOutbox.enqueue(userId, intent)
                throw error
              }
            })
            console.log(`[Firestore] Study ${studyId} synced successfully`)
          } catch (studyError) {
            console.error(`Failed to sync study ${studyId}:`, studyError)
            appLogger.captureError('sync', 'study.sync_failed', studyError, {
              operation: 'write',
            })
            throw studyError
          }
        })
      )
    } catch (studiesError) {
      console.error('Studies sync failed:', studiesError)
      toast.error(i18n.t('app.syncError'))
    }
    return result
  }

  if (deleteStudy.match(action)) {
    if (isLocalOnlyStudyAction(action)) return result
    if (!diffState?.user?.bible?.studies) return result
    const { studies } = diffState.user.bible

    try {
      await Promise.all(
        Object.entries(studies).map(async ([studyId]) => {
          const studyDocRef = doc(firebaseDb, 'studies', studyId)
          const intent: FirestoreSyncIntent = {
            kind: 'document-delete',
            path: ['studies', studyId],
          }
          if (queueOnly) {
            await queueSyncIntents(userId, [intent])
            return
          }

          try {
            await runFirestoreSyncIntentsSerialized(userId, [intent], async () => {
              try {
                await deleteDoc(studyDocRef)
                firestoreSyncOutbox.supersedePending(userId, intent)
              } catch (error) {
                firestoreSyncOutbox.enqueue(userId, intent)
                throw error
              }
            })
            console.log(`[Firestore] Study ${studyId} deleted successfully`)
          } catch (deleteError) {
            console.error(`Failed to delete study ${studyId}:`, deleteError)
            appLogger.captureError('sync', 'study.sync_failed', deleteError, {
              operation: 'delete',
            })
            throw deleteError
          }
        })
      )
    } catch (deletionError) {
      console.error('Studies deletion failed:', deletionError)
      toast.error(i18n.t('app.syncError'))
    }
    return result
  }

  // ========== IMPORT DATA (migration vers sous-collections) ==========
  if (importData.match(action)) {
    const {
      bible,
      studies,
      plan: importedPlan,
      cards: importedCardEntries,
    } = canonicalizeImportedDataForFirestore(action.payload) as ImportDataPayload & {
      plan?: RootState['plan']['ongoingPlans']
    }
    const importedCards = parseCollectedCards(importedCardEntries)
    const hasImportedCards = !!importedCards && Object.keys(importedCards).length > 0
    const importedBible = bible as unknown as Record<string, unknown>
    const importFallbackIntents: FirestoreSyncIntent[] = SUBCOLLECTION_NAMES.flatMap(collection => {
      if (collection === 'tabGroups') return []
      const collectionData = importedBible?.[collection]
      if (!isRecord(collectionData) || Object.keys(collectionData).length === 0) return []
      return [
        {
          kind: 'subcollection' as const,
          collection,
          set: removeUndefinedVariables(collectionData) as Record<string, SyncRecord>,
          delete: [],
        },
      ]
    })
    if (bible?.settings) {
      importFallbackIntents.push({
        kind: 'document-set',
        path: ['users', userId],
        data: { bible: { settings: removeUndefinedVariables(bible.settings) } },
        merge: true,
      })
    }
    if (importedPlan) {
      importFallbackIntents.push({
        kind: 'document-set',
        path: ['users', userId],
        data: { plan: removeUndefinedVariables(importedPlan) },
        merge: true,
      })
    }
    if (hasImportedCards) {
      importFallbackIntents.push({
        kind: 'document-set',
        path: ['users', userId],
        data: { cards: importedCards },
        merge: true,
      })
    }

    await syncIntents('import_data', importFallbackIntents, async () => {
      // 1. Migrer les données vers les sous-collections
      await migrateImportedDataToSubcollections(userId, {
        bookmarks: bible?.bookmarks,
        highlights: bible?.highlights,
        notes: bible?.notes,
        links: bible?.links,
        tags: bible?.tags,
        strongsHebreu: bible?.strongsHebreu,
        strongsGrec: bible?.strongsGrec,
        words: bible?.words,
        naves: bible?.naves,
        wordAnnotations: bible?.wordAnnotations,
        relations: bible?.relations,
        relationIndex: bible?.relationIndex,
        relationPairs: bible?.relationPairs,
      })

      // 2. Sync settings dans le document user
      if (bible?.settings) {
        await setDoc(
          userDocRef,
          { bible: { settings: removeUndefinedVariables(bible.settings) } },
          { merge: true }
        )
      }

      // 3. Sync plan
      if (importedPlan) {
        await setDoc(userDocRef, { plan: removeUndefinedVariables(importedPlan) }, { merge: true })
      }

      // 4. Sync the collected cards, merged into the account's
      if (hasImportedCards) {
        await setDoc(userDocRef, { cards: importedCards }, { merge: true })
      }
    })

    // 5. Sync studies (collection séparée)
    if (studies && Object.keys(studies).length > 0) {
      try {
        await Promise.all(
          Object.entries(studies).map(async ([studyId, study]) => {
            const intent: FirestoreSyncIntent = {
              kind: 'document-set',
              path: ['studies', studyId],
              data: removeUndefinedVariables(study) as unknown as SyncRecord,
              merge: true,
            }
            if (queueOnly) {
              await queueSyncIntents(userId, [intent])
              return
            }
            await runFirestoreSyncIntentsSerialized(userId, [intent], async () => {
              try {
                await setDoc(doc(firebaseDb, 'studies', studyId), intent.data, { merge: true })
                firestoreSyncOutbox.supersedePending(userId, intent)
              } catch (error) {
                firestoreSyncOutbox.enqueue(userId, intent)
                throw error
              }
            })
          })
        )
        console.log('[Sync] Studies imported successfully')
      } catch (studiesError) {
        console.error('[Sync] Failed to import studies:', studiesError)
        appLogger.captureError('sync', 'studies.import_failed', studiesError, {
          studyCount: Object.keys(studies).length,
        })
        toast.error(i18n.t('app.syncError'))
      }
    }
    return result
  }

  return result
}

export default firestoreMiddleware
