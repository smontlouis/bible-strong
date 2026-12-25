import * as FileSystem from 'expo-file-system/legacy'

/**
 * The folder that holds the downloaded resources (Bibles, study databases, daily readings,
 * portrait packs), ending with `/`. Every resource path starts here, so that one setting can later
 * put them on an Android SD card (#593); the reader's own data (persisted store, backups, tab
 * previews) and the files of older versions stay in the documents folder.
 *
 * Today it is always the documents folder.
 */
export const getResourcesRoot = (): string => FileSystem.documentDirectory ?? ''
