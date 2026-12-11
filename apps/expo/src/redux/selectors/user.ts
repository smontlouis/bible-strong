import { createSelector } from '@reduxjs/toolkit'
import { RootState } from '~redux/modules/reducer'
import type { CurrentTheme } from '~common/types'
import { getThemePalette } from '~themes/themePalette'
import i18next from 'i18next'
import { getDefaultBibleVersion } from '~helpers/languageUtils'
import {
  resolveDefaultStrongBibleVersionId,
  type StrongBibleVersionId,
} from '~helpers/strongBiblePublications'

// Base selectors
const selectUser = (state: RootState) => state.user
const selectBibleSettings = (state: RootState) => state.user.bible.settings

/**
 * The reading Bible the user set, or the one of the app language. Reads i18next itself rather than
 * ~i18n, which would set up the translations wherever a selector is imported.
 */
export const selectDefaultBibleVersion = (state: RootState): string =>
  state.user.bible.settings.defaultBibleVersion || getDefaultBibleVersion(i18next.language ?? '')

/**
 * The Strong Bible used when nothing open has a Strong index (lexicon opened from More, a reading
 * Bible without Strong): the one picked in Bible defaults, otherwise the reading Bible's language.
 */
export const selectDefaultStrongBibleVersionId = (state: RootState): StrongBibleVersionId =>
  resolveDefaultStrongBibleVersionId(
    state.user.bible.settings.defaultStrongBibleVersionId,
    selectDefaultBibleVersion(state)
  )

// Selector for user login info (used in useLogin hook)
export const selectUserLoginInfo = createSelector([selectUser], user => ({
  id: user.id,
  email: user.email,
  displayName: user.displayName,
  photoURL: user.photoURL,
  emailVerified: user.emailVerified,
  provider: user.provider,
  createdAt: user.createdAt,
}))

// Selector for checking if user is logged in
export const selectIsLogged = (state: RootState) => !!state.user.id

// Selector for font family
export const selectFontFamily = (state: RootState) => state.user.fontFamily

// Selector for bible settings (used in ParamsModal)
export const selectBibleSettingsForParams = createSelector(
  [selectBibleSettings, selectFontFamily],
  (settings, fontFamily) => ({
    fontFamily,
    fontSizeScale: settings.fontSizeScale,
    preferredColorScheme: settings.preferredColorScheme,
    preferredLightTheme: settings.preferredLightTheme,
    preferredDarkTheme: settings.preferredDarkTheme,
  })
)

// Selector for theme preferences
export const selectThemePreferences = createSelector([selectBibleSettings], settings => ({
  preferredColorScheme: settings.preferredColorScheme,
  preferredLightTheme: settings.preferredLightTheme,
  preferredDarkTheme: settings.preferredDarkTheme,
}))

// Selector factory for the current theme's palette, with the reader's highlight colours
export const makeColorsSelector = () =>
  createSelector(
    [
      (state: RootState) => state.user.bible.settings.colors,
      (_: RootState, currentTheme: CurrentTheme) => currentTheme,
    ],
    (colors, currentTheme) => getThemePalette(currentTheme, colors)
  )

// Selector for highlights (used in HighlightsScreen)
export const selectHighlightsObj = (state: RootState) => state.user.bible.highlights

// Selector for compare versions (used in CompareVersesTabScreen)
export const selectCompareVersions = createSelector(
  [(state: RootState) => state.user.bible.settings.compare],
  compare =>
    Object.entries(compare)
      .filter(([, enabled]) => enabled)
      .map(([versionId]) => versionId)
)
