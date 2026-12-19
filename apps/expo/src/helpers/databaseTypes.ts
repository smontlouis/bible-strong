import * as FileSystem from 'expo-file-system/legacy'

import { getResourcesRoot } from './resourcesRoot'
import type { ResourceLanguage } from '@bible-strong/resource-domain/interlinear-bible'

export type { ResourceLanguage } from '@bible-strong/resource-domain/interlinear-bible'

export type DatabaseId = 'DICTIONNAIRE' | 'NAVE' | 'TRESOR' | 'MHY' | 'TIMELINE' | 'BIBLES'

// Databases that have language-specific content
export const LANGUAGE_SPECIFIC_DBS: DatabaseId[] = ['DICTIONNAIRE', 'NAVE', 'MHY', 'TIMELINE']

// Databases that are shared across languages (no translation needed)
export const SHARED_DBS: DatabaseId[] = ['TRESOR', 'BIBLES']

// Databases that can have their language changed by the user
export const USER_SELECTABLE_DBS: DatabaseId[] = ['DICTIONNAIRE', 'NAVE', 'MHY', 'TIMELINE']

// Databases that only exist in French
export const FRENCH_ONLY_DBS: DatabaseId[] = ['MHY']

export const isSharedDB = (dbId: DatabaseId): boolean => SHARED_DBS.includes(dbId)

export const isLanguageSpecificDB = (dbId: DatabaseId): boolean =>
  LANGUAGE_SPECIFIC_DBS.includes(dbId)

// Base paths, under the resources root (`resourcesRoot.ts`)
export const getBaseSqliteDir = (): string => `${getResourcesRoot()}SQLite`

/** Where the databases sat before the language folders: always the documents folder. */
export const LEGACY_SQLITE_DIR = `${FileSystem.documentDirectory}SQLite`

// Get SQLite directory path for a specific language
export const getSqliteDirPath = (lang?: ResourceLanguage): string => {
  if (!lang) return getBaseSqliteDir()
  return `${getBaseSqliteDir()}/${lang}`
}

// Get shared SQLite directory path
export const getSharedSqliteDirPath = (): string => `${getBaseSqliteDir()}/shared`

// Get the directory of the JSON resources by language
export const getJsonDirPath = (lang: ResourceLanguage): string => `${getResourcesRoot()}${lang}`
