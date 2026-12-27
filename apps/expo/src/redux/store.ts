import { analyticsMiddleware } from './analyticsMiddleware'
import { journeyStepsMiddleware } from './journeyStepsMiddleware'
import { readingJournalMiddleware } from './readingJournalMiddleware'
import { configureStore as createRTKStore } from '@reduxjs/toolkit'
import {
  persistStore,
  persistReducer,
  createMigrate,
  getStoredState,
  type PersistConfig,
} from 'redux-persist'
import type { PersistedState } from 'redux-persist/es/types'
import autoMergeLevel2 from 'redux-persist/lib/stateReconciler/autoMergeLevel2'
import devToolsEnhancer from 'redux-devtools-expo-dev-plugin'
import { AppState, Platform } from 'react-native'

import firestoreMiddleware from './firestoreMiddleware'
import { logger, crashReporter } from './logMiddleware'
import migrations from './migrations'
import { applyPreferredColorScheme, themeAppearanceMiddleware } from './themeAppearanceMiddleware'

import reducer from '~redux/modules/reducer'
import { mmkvStorage, storage } from '~helpers/storage'
import { tryCaptureLegacyReferenceEvidenceFromReduxState } from '../migrations/legacyResourceEvidence'
import {
  LEGACY_COMMENTARY_SELECTION_STORAGE_KEY,
  migrateCommentarySelectionState,
} from '~features/commentaries/commentarySelection'

type RootReducerState = ReturnType<typeof reducer>
// The whole `user` slice (highlights, notes, Studies…) is serialized at each write: changes are
// written at most once a second, and at once when the app leaves the foreground (see below).
export const PERSIST_THROTTLE_MS = 1000

type HotModule = NodeJS.Module & {
  hot?: {
    accept: (callback: () => void) => void
  }
}

function configureStore() {
  const persistConfig: PersistConfig<RootReducerState> = {
    key: 'root',
    keyPrefix: '',
    storage: mmkvStorage,
    stateReconciler: autoMergeLevel2,
    version: 40,
    throttle: PERSIST_THROTTLE_MS,
    // debug: true,
    blacklist: ['plan'],
    migrate: createMigrate(migrations as unknown as Parameters<typeof createMigrate>[0], {
      debug: true,
    }),
    timeout: null as unknown as number,
  }

  // MMKV migration
  persistConfig.getStoredState = async config => {
    const storedState = (await getStoredState(config).catch(async () => {
      if (Platform.OS === 'web') return undefined
      const { default: FilesystemStorage } = await import('redux-persist-filesystem-storage')
      return getStoredState({ ...config, storage: FilesystemStorage })
    })) as PersistedState
    tryCaptureLegacyReferenceEvidenceFromReduxState(storedState, storage)
    const legacyCommentarySelection = storage.getString(LEGACY_COMMENTARY_SELECTION_STORAGE_KEY)
    if (legacyCommentarySelection && storedState && typeof storedState === 'object') {
      try {
        const persistedUser = (
          storedState as PersistedState & {
            user?: { bible?: { settings?: { commentarySelection?: unknown } } }
          }
        ).user
        const persistedSettings = persistedUser?.bible?.settings
        if (persistedSettings && persistedSettings.commentarySelection === undefined) {
          persistedSettings.commentarySelection = migrateCommentarySelectionState(
            JSON.parse(legacyCommentarySelection)
          )
        }
      } catch {
        // Ignore a malformed legacy preference; migration 38 will use language defaults.
      }
    }
    return storedState
  }

  const persistedReducer = persistReducer(persistConfig, reducer)

  const store = createRTKStore({
    reducer: persistedReducer,
    middleware: getDefaultMiddleware =>
      getDefaultMiddleware({
        serializableCheck: false,
        immutableCheck: false,
      }).concat(
        logger,
        crashReporter,
        themeAppearanceMiddleware,
        firestoreMiddleware,
        analyticsMiddleware,
        readingJournalMiddleware,
        journeyStepsMiddleware
      ),
    devTools: false,
    enhancers: defaultEnhancers =>
      __DEV__ ? [...defaultEnhancers, devToolsEnhancer()] : defaultEnhancers,
  })

  const manualPersistOptions = { manualPersist: true } as Parameters<typeof persistStore>[1] & {
    manualPersist: boolean
  }
  const persistor = persistStore(store, manualPersistOptions, () => {
    const preferredColorScheme = store.getState().user.bible.settings.preferredColorScheme
    if (preferredColorScheme !== 'auto') {
      applyPreferredColorScheme(preferredColorScheme)
    }
  })
  let persistenceStarted = false
  const startPersistence = () => {
    if (persistenceStarted) return
    persistenceStarted = true
    persistor.persist()
    // The app may be ended without notice once in the background: what is waiting is written now,
    // after the other listeners of the same change (such as a Study saving its last edit).
    AppState.addEventListener('change', status => {
      if (status !== 'active') void Promise.resolve().then(() => persistor.flush())
    })
  }
  // persistor.purge() // Purge async storage
  // storage.clearAll()

  if (__DEV__) {
    const hotModule = module as HotModule
    if (hotModule.hot) {
      hotModule.hot.accept(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const nextRootReducer = require('./modules/reducer').default
        store.replaceReducer(nextRootReducer)
      })
    }
  }

  return { store, persistor, startPersistence }
}

export const { store, persistor, startPersistence } = configureStore()

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
