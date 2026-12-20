import { createAction } from '@reduxjs/toolkit'
import { PreferredColorScheme, PreferredDarkTheme, PreferredLightTheme } from '~common/types'
import type { DefaultColorKey } from '~helpers/constants'
import { HighlightType, type ReadingModeSettings } from '../user'
import type { StrongBibleVersionId } from '~helpers/strongBiblePublications'

// Action type constants for backward compatibility
export const SET_SETTINGS_ALIGN_CONTENT = 'user/SET_SETTINGS_ALIGN_CONTENT'
export const SET_SETTINGS_LINE_HEIGHT = 'user/SET_SETTINGS_LINE_HEIGHT'
export const INCREASE_SETTINGS_FONTSIZE_SCALE = 'user/INCREASE_SETTINGS_FONTSIZE_SCALE'
export const DECREASE_SETTINGS_FONTSIZE_SCALE = 'user/DECREASE_SETTINGS_FONTSIZE_SCALE'
export const SET_SETTINGS_TEXT_DISPLAY = 'user/SET_SETTINGS_TEXT_DISPLAY'
export const SET_SETTINGS_PRESS = 'user/SET_SETTINGS_PRESS'
export const SET_SETTINGS_NOTES_DISPLAY = 'user/SET_SETTINGS_NOTES_DISPLAY'
export const SET_SETTINGS_LINKS_DISPLAY = 'user/SET_SETTINGS_LINKS_DISPLAY'
export const SET_SETTINGS_RELATIONS_DISPLAY = 'user/SET_SETTINGS_RELATIONS_DISPLAY'
export const SET_SETTINGS_TAGS_DISPLAY = 'user/SET_SETTINGS_TAGS_DISPLAY'
export const SET_SETTINGS_COMMENTS_DISPLAY = 'user/SET_SETTINGS_COMMENTS_DISPLAY'
export const CHANGE_COLOR = 'user/CHANGE_COLOR'
export const SET_SETTINGS_PREFERRED_COLOR_SCHEME = 'user/SET_SETTINGS_PREFERRED_COLOR_SCHEME'
export const SET_SETTINGS_PREFERRED_LIGHT_THEME = 'user/SET_SETTINGS_PREFERRED_LIGHT_THEME'
export const SET_SETTINGS_PREFERRED_DARK_THEME = 'user/SET_SETTINGS_PREFERRED_DARK_THEME'
export const TOGGLE_SETTINGS_SHARE_VERSE_NUMBERS = 'user/SET_SETTINGS_SHARE_VERSE_NUMBERS'
export const TOGGLE_SETTINGS_SHARE_INLINE_VERSES = 'user/SET_SETTINGS_SHARE_INLINE_VERSES'
export const TOGGLE_SETTINGS_SHARE_QUOTES = 'user/SET_SETTINGS_SHARE_QUOTES'
export const SET_DEFAULT_COLOR_NAME = 'user/SET_DEFAULT_COLOR_NAME'
export const SET_DEFAULT_COLOR_TYPE = 'user/SET_DEFAULT_COLOR_TYPE'
export const SET_DEFAULT_BIBLE_VERSION = 'user/SET_DEFAULT_BIBLE_VERSION'
export const SET_DEFAULT_STRONG_BIBLE_VERSION = 'user/SET_DEFAULT_STRONG_BIBLE_VERSION'
export const SET_SETTINGS_RED_WORDS_DISPLAY = 'user/SET_SETTINGS_RED_WORDS_DISPLAY'
export const SET_SETTINGS_CARD_COLLECTION = 'user/SET_SETTINGS_CARD_COLLECTION'
export const SET_READING_MODE_SETTINGS = 'user/SET_READING_MODE_SETTINGS'
export const SET_SETTINGS_FOOTER_AUDIO = 'user/SET_SETTINGS_FOOTER_AUDIO'
export const SET_SETTINGS_BOOK_INTRODUCTIONS = 'user/SET_SETTINGS_BOOK_INTRODUCTIONS'
export const SET_SETTINGS_CONTEXTUAL_INFORMATION_DISPLAY =
  'user/SET_SETTINGS_CONTEXTUAL_INFORMATION_DISPLAY'
export const SET_SETTINGS_COMMENTARY_SELECTION = 'user/SET_SETTINGS_COMMENTARY_SELECTION'
export const REORDER_SETTINGS_COMMENTARY_SELECTION = 'user/REORDER_SETTINGS_COMMENTARY_SELECTION'

// RTK Action Creators
export const setSettingsAlignContent = createAction(
  SET_SETTINGS_ALIGN_CONTENT,
  (payload: string) => ({ payload })
)

export const setSettingsLineHeight = createAction(
  SET_SETTINGS_LINE_HEIGHT,
  (payload: 'normal' | 'small' | 'large') => ({ payload })
)

export const setSettingsTextDisplay = createAction(
  SET_SETTINGS_TEXT_DISPLAY,
  (payload: string) => ({ payload })
)

export const setSettingsPreferredColorScheme = createAction(
  SET_SETTINGS_PREFERRED_COLOR_SCHEME,
  (payload: PreferredColorScheme) => ({ payload })
)

export const setSettingsPreferredLightTheme = createAction(
  SET_SETTINGS_PREFERRED_LIGHT_THEME,
  (payload: PreferredLightTheme) => ({ payload })
)

export const setSettingsPreferredDarkTheme = createAction(
  SET_SETTINGS_PREFERRED_DARK_THEME,
  (payload: PreferredDarkTheme) => ({ payload })
)

export const setSettingsNotesDisplay = createAction(
  SET_SETTINGS_NOTES_DISPLAY,
  (payload: string) => ({ payload })
)

export const setSettingsLinksDisplay = createAction(
  SET_SETTINGS_LINKS_DISPLAY,
  (payload: 'inline' | 'block') => ({ payload })
)

export const setSettingsRelationsDisplay = createAction(
  SET_SETTINGS_RELATIONS_DISPLAY,
  (payload: 'inline' | 'block') => ({ payload })
)

export const setSettingsTagsDisplay = createAction(
  SET_SETTINGS_TAGS_DISPLAY,
  (payload: 'inline' | 'block') => ({ payload })
)

export const setSettingsCommentaires = createAction(
  SET_SETTINGS_COMMENTS_DISPLAY,
  (payload: boolean) => ({ payload })
)

export const setSettingsCommentarySelection = createAction(
  SET_SETTINGS_COMMENTARY_SELECTION,
  (payload: string[]) => ({ payload })
)

export const reorderSettingsCommentarySelection = createAction(
  REORDER_SETTINGS_COMMENTARY_SELECTION,
  (payload: string[]) => ({ payload })
)

export const increaseSettingsFontSizeScale = createAction(INCREASE_SETTINGS_FONTSIZE_SCALE)

export const decreaseSettingsFontSizeScale = createAction(DECREASE_SETTINGS_FONTSIZE_SCALE)

export const setSettingsPress = createAction(SET_SETTINGS_PRESS, (payload: string) => ({
  payload,
}))

export const changeColor = createAction(
  CHANGE_COLOR,
  ({ name, color }: { name: DefaultColorKey; color?: string }) => ({
    payload: { name, color },
  })
)

export const toggleSettingsShareVerseNumbers = createAction(TOGGLE_SETTINGS_SHARE_VERSE_NUMBERS)

export const toggleSettingsShareLineBreaks = createAction(TOGGLE_SETTINGS_SHARE_INLINE_VERSES)

export const toggleSettingsShareQuotes = createAction(TOGGLE_SETTINGS_SHARE_QUOTES)

export const setDefaultColorName = createAction(
  SET_DEFAULT_COLOR_NAME,
  (colorKey: string, name?: string) => ({
    payload: { colorKey, name },
  })
)

export const setDefaultColorType = createAction(
  SET_DEFAULT_COLOR_TYPE,
  (colorKey: string, type?: HighlightType) => ({
    payload: { colorKey, type },
  })
)

// `localOnly` keeps language-derived defaults (onboarding) from overwriting the
// reading version the account already synced from another install.
export const setDefaultBibleVersion = createAction(
  SET_DEFAULT_BIBLE_VERSION,
  (payload: string, options?: { localOnly?: boolean }) => ({
    payload,
    meta: { localOnly: options?.localOnly ?? false },
  })
)

export const isSyncedDefaultBibleVersionAction = (action: {
  type: string
}): action is ReturnType<typeof setDefaultBibleVersion> =>
  setDefaultBibleVersion.match(action) && !action.meta.localOnly

export const setDefaultStrongBibleVersion = createAction(
  SET_DEFAULT_STRONG_BIBLE_VERSION,
  (payload: StrongBibleVersionId) => ({ payload })
)

export const setSettingsRedWordsDisplay = createAction(
  SET_SETTINGS_RED_WORDS_DISPLAY,
  (payload: boolean) => ({ payload })
)

export const setSettingsContextualInformationDisplay = createAction(
  SET_SETTINGS_CONTEXTUAL_INFORMATION_DISPLAY,
  (payload: boolean) => ({ payload })
)

export const isContextualInformationDisplayEnabled = (value?: boolean): boolean => value !== false

/** The collectible cards (ADR-0090): the dots of the chapters, the cards of the characters and the album of the home. */
export const setSettingsCardCollection = createAction(
  SET_SETTINGS_CARD_COLLECTION,
  (payload: boolean) => ({ payload })
)

/**
 * Reading mode's own page (font, size, spacing, margins, zen): what the reader changed there only.
 * Merged into what is stored; the reader's other settings stay as they are.
 */
export const setReadingModeSettings = createAction(
  SET_READING_MODE_SETTINGS,
  (payload: Partial<ReadingModeSettings>) => ({ payload })
)

/** On unless the reader turned it off: a reader from before the setting collects cards. */
export const isCardCollectionEnabled = (value?: boolean): boolean => value !== false

/** The block that floats under the Bible text: the play button of the chapter and the music. */
export const setSettingsFooterAudio = createAction(
  SET_SETTINGS_FOOTER_AUDIO,
  (payload: boolean) => ({
    payload,
  })
)

/** On unless the reader turned it off. */
export const isFooterAudioEnabled = (value?: boolean): boolean => value !== false

/** Whether moving from one book to the next goes through its introduction (ADR-0121). */
export const setSettingsBookIntroductions = createAction(
  SET_SETTINGS_BOOK_INTRODUCTIONS,
  (payload: boolean) => ({ payload })
)

/** On unless the reader turned it off. */
export const isBookIntroductionsBetweenBooksEnabled = (value?: boolean): boolean => value !== false

/** « Mes versions » in the version selector, in the order the reader added them. */
export const setFavoriteBibleVersions = createAction<string[]>('user/SET_FAVORITE_BIBLE_VERSIONS')

/** The languages taken out of the version selector. */
export const setHiddenBibleVersionSections = createAction<string[]>(
  'user/SET_HIDDEN_BIBLE_VERSION_SECTIONS'
)

/** The languages of the version selector left unfolded. */
export const setExpandedBibleVersionSections = createAction<string[]>(
  'user/SET_EXPANDED_BIBLE_VERSION_SECTIONS'
)

export const setSettingsInlineCommentaries = createAction<string[]>(
  'user/SET_SETTINGS_INLINE_COMMENTARIES'
)

export const setSettingsInlineCommentariesEnabled = createAction<boolean>(
  'user/SET_SETTINGS_INLINE_COMMENTARIES_ENABLED'
)
