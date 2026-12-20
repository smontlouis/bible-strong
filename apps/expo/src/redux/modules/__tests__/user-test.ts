// Mock react-native before other imports
import type { ChangelogItem } from '~common/types'
import { diff } from '~helpers/deep-obj'
import { buildCompareSettingsWrite } from '../../compareSelectionSync'
import reducer, {
  UserState,
  verifyEmail,
  setFontFamily,
  saveAllLogsAsSeen,
  onUserLoginSuccess,
  onUserLogout,
  onUserUpdateProfile,
  receiveSubcollectionUpdates,
  setNotificationVOD,
  setDailyMeditation,
  setNotificationId,
  toggleCompareVersion,
  resetCompareVersion,
  receiveLiveUpdates,
  importData,
  addChangelog,
  getChangelogFail,
  appFetchData,
  appFetchDataFail,
} from '../user'
import {
  canStartRemoteHydration,
  createAccountEntryState,
  reduceAccountEntry,
} from '~helpers/accountEntry'

jest.mock('react-native', () => ({
  Appearance: {
    getColorScheme: jest.fn(() => 'light'),
  },
}))

// Mock expo-file-system
jest.mock('expo-file-system/legacy', () => ({}))
jest.mock('expo-file-system', () => ({}))

// Mock expo-sqlite
jest.mock('expo-sqlite', () => ({}))

// Mock bibleVersions and databases to avoid deep import chains
jest.mock('~helpers/bibleVersions', () => ({
  versions: {},
  getIfVersionNeedsUpdate: jest.fn(),
}))

jest.mock('~helpers/databases', () => ({
  databases: {},
  getIfDatabaseNeedsUpdate: jest.fn(),
}))

// Mock modules before importing reducer
jest.mock('~state/tabs', () => ({
  tabGroupsAtom: {},
}))

jest.mock('jotai/vanilla', () => ({
  getDefaultStore: jest.fn(() => ({
    set: jest.fn(),
  })),
}))

jest.mock('~helpers/firebase', () => ({
  firebaseDb: {
    collection: jest.fn(),
  },
}))

jest.mock('~i18n', () => ({
  getLanguage: jest.fn(() => 'fr'),
  getAppResourceLanguage: jest.fn(() => 'fr'),
}))

jest.mock('~helpers/languageUtils', () => ({
  getDefaultBibleVersion: jest.fn(() => 'LSG'),
  getResourceLanguageForAppLanguage: (lang: string) => (lang === 'fr' ? 'fr' : 'en'),
}))

// Mock theme imports
jest.mock('~themes/colors', () => ({ primary: '#000' }))
jest.mock('~themes/darkColors', () => ({ primary: '#111' }))
jest.mock('~themes/blackColors', () => ({ primary: '#222' }))
jest.mock('~themes/sepiaColors', () => ({ primary: '#333' }))
jest.mock('~themes/natureColors', () => ({ primary: '#444' }))
jest.mock('~themes/sunsetColors', () => ({ primary: '#555' }))
jest.mock('~themes/mauveColors', () => ({ primary: '#666' }))
jest.mock('~themes/nightColors', () => ({ primary: '#777' }))

const getInitialState = (): UserState =>
  ({
    id: '',
    email: '',
    displayName: '',
    photoURL: '',
    provider: '',
    emailVerified: false,
    createdAt: null,
    isLoading: true,
    notifications: {
      verseOfTheDay: '',
      notificationId: '',
    },
    changelog: {
      isLoading: true,
      lastSeen: 0,
      data: [],
    },
    needsUpdate: {},
    fontFamily: 'Avenir',
    bible: {
      changelog: {},
      bookmarks: {},
      highlights: {},
      notes: {},
      links: {},
      studies: {},
      tags: {},
      strongsHebreu: {},
      strongsGrec: {},
      words: {},
      naves: {},
      settings: {
        defaultBibleVersion: 'LSG',
        alignContent: 'left',
        lineHeight: 'normal',
        fontSizeScale: 0,
        textDisplay: 'inline',
        preferredColorScheme: 'auto',
        preferredLightTheme: 'default',
        preferredDarkTheme: 'dark',
        press: 'longPress',
        notesDisplay: 'inline',
        linksDisplay: 'inline',
        commentsDisplay: false,
        shareVerses: {
          hasVerseNumbers: true,
          hasInlineVerses: true,
          hasQuotes: true,
          hasAppName: true,
        },
        fontFamily: 'Avenir',
        theme: 'default',
        colors: {
          default: { primary: '#000' },
          dark: { primary: '#111' },
          black: { primary: '#222' },
          sepia: { primary: '#333' },
          nature: { primary: '#444' },
          sunset: { primary: '#555' },
          mauve: { primary: '#666' },
          night: { primary: '#777' },
        },
        compare: {},
        compareSelectionVersion: 2,
        customHighlightColors: [],
      },
    },
  }) as unknown as UserState

// Helper to create partial state for testing
const createState = (overrides: Partial<UserState>): UserState =>
  ({
    ...getInitialState(),
    ...overrides,
  }) as unknown as UserState

describe('User Reducer', () => {
  let initialState: UserState

  beforeEach(() => {
    initialState = getInitialState()
  })

  it('starts a fresh installation with verse-of-the-day notifications disabled', () => {
    const freshState = reducer(undefined, { type: '@@INIT' })

    expect(freshState.notifications.verseOfTheDay).toBe('')
  })

  it('starts a fresh installation without an implicit comparison version', () => {
    const freshState = reducer(undefined, { type: '@@INIT' })

    expect(freshState.bible.settings.compare).toEqual({})
    expect(freshState.bible.settings.compareSelectionVersion).toBe(2)
  })

  describe('daily-reading source', () => {
    it('keeps the standalone verse by default and preserves reminders when changing source', () => {
      expect(initialState.bible.settings.dailyMeditationId).toBeUndefined()
      const selected = reducer(initialState, setDailyMeditation('avec-dieu-chaque-jour'))
      expect(selected.bible.settings.dailyMeditationId).toBe('avec-dieu-chaque-jour')
      expect(selected.notifications).toEqual(initialState.notifications)
      const restored = reducer(selected, setDailyMeditation(null))
      expect(restored.bible.settings.dailyMeditationId).toBeNull()
      expect(restored.notifications).toEqual(initialState.notifications)
    })

    it('keeps the selected source through a settings import', () => {
      const selected = reducer(initialState, setDailyMeditation('avec-dieu-chaque-jour'))
      const restored = reducer(initialState, importData({ bible: selected.bible, studies: {} }))
      expect(restored.bible.settings.dailyMeditationId).toBe('avec-dieu-chaque-jour')
    })
  })

  describe('verifyEmail', () => {
    it('should set emailVerified to true', () => {
      const state = createState({ emailVerified: false })
      const newState = reducer(state, verifyEmail())
      expect(newState.emailVerified).toBe(true)
    })
  })

  describe('appFetchData', () => {
    it('should set isLoading to true', () => {
      const state = createState({ isLoading: false })
      const newState = reducer(state, appFetchData())
      expect(newState.isLoading).toBe(true)
    })
  })

  describe('appFetchDataFail', () => {
    it('should set isLoading to false', () => {
      const state = createState({ isLoading: true })
      const newState = reducer(state, appFetchDataFail())
      expect(newState.isLoading).toBe(false)
    })
  })

  describe('setFontFamily', () => {
    it('should set font family', () => {
      const newState = reducer(initialState, setFontFamily('Roboto'))
      expect(newState.fontFamily).toBe('Roboto')
    })
  })

  describe('setNotificationVOD', () => {
    it('should set verse of the day notification time', () => {
      const newState = reducer(initialState, setNotificationVOD('08:30'))
      expect(newState.notifications.verseOfTheDay).toBe('08:30')
    })
  })

  describe('setNotificationId', () => {
    it('should set notification id', () => {
      const newState = reducer(initialState, setNotificationId('notification-123'))
      expect(newState.notifications.notificationId).toBe('notification-123')
    })
  })

  describe('onUserLoginSuccess', () => {
    it('should set user profile on login', () => {
      const profile = {
        id: 'user-123',
        email: 'test@example.com',
        displayName: 'Test User',
        photoURL: 'https://example.com/photo.jpg',
        provider: 'google.com',
        emailVerified: true,
        createdAt: '2023-01-01',
      }
      const newState = reducer(initialState, onUserLoginSuccess({ profile }))
      expect(newState.id).toBe('user-123')
      expect(newState.email).toBe('test@example.com')
      expect(newState.displayName).toBe('Test User')
      expect(newState.photoURL).toBe('https://example.com/photo.jpg')
      expect(newState.provider).toBe('google.com')
      expect(newState.emailVerified).toBe(true)
      expect(newState.createdAt).toBe('2023-01-01')
      expect(newState.isLoading).toBe(false)
    })

    it('should not overwrite existing displayName', () => {
      const state = createState({ displayName: 'Existing Name' })
      const profile = {
        id: 'user-123',
        email: 'test@example.com',
        displayName: 'New Name',
        photoURL: '',
        provider: 'email',
        emailVerified: false,
        createdAt: null,
      }
      const newState = reducer(state, onUserLoginSuccess({ profile }))
      expect(newState.displayName).toBe('Existing Name')
    })

    it('reproduces empty snapshot loss and keeps the new-account hydration gate closed', () => {
      const guestState = createState({
        bible: {
          ...initialState.bible,
          bookmarks: {
            'guest-bookmark': {
              id: 'guest-bookmark',
              name: 'Guest bookmark',
              color: '#123456',
              book: 1,
              chapter: 1,
              verse: 1,
              version: 'LSG',
              date: 1,
            },
          },
        },
      })
      const emptyRemoteSnapshot = receiveSubcollectionUpdates({
        collection: 'bookmarks',
        data: {},
        changes: { added: {}, modified: {}, removed: [] },
        isInitialLoad: true,
      })

      let accountEntry = createAccountEntryState()
      accountEntry = reduceAccountEntry(accountEntry, { type: 'authentication-started' })
      accountEntry = reduceAccountEntry(accountEntry, {
        type: 'account-classified',
        classification: 'new-account',
        userId: 'new-user',
      })
      accountEntry = reduceAccountEntry(accountEntry, { type: 'backup-finished' })

      const stateWithoutGate = reducer(guestState, emptyRemoteSnapshot)
      const hydrationEnabled = canStartRemoteHydration(accountEntry)
      const stateWithGate = hydrationEnabled ? reducer(guestState, emptyRemoteSnapshot) : guestState

      expect(stateWithoutGate.bible.bookmarks).toEqual({})
      expect(hydrationEnabled).toBe(false)
      expect(stateWithGate.bible.bookmarks).toHaveProperty('guest-bookmark')
    })
  })

  describe('onUserUpdateProfile', () => {
    it('should update displayName', () => {
      const newState = reducer(initialState, onUserUpdateProfile({ displayName: 'Updated Name' }))
      expect(newState.displayName).toBe('Updated Name')
    })

    it('should update photoURL', () => {
      const newState = reducer(
        initialState,
        onUserUpdateProfile({ photoURL: 'https://new-photo.com' })
      )
      expect(newState.photoURL).toBe('https://new-photo.com')
    })

    it('should update emailVerified', () => {
      const newState = reducer(initialState, onUserUpdateProfile({ emailVerified: true }))
      expect(newState.emailVerified).toBe(true)
    })
  })

  describe('onUserLogout', () => {
    it('should reset state but keep changelog', () => {
      const loggedInState = {
        ...initialState,
        id: 'user-123',
        email: 'test@example.com',
        displayName: 'Test User',
        bible: {
          ...initialState.bible,
          changelog: { '2023-01-01': true },
          bookmarks: {
            'bookmark-1': {
              id: 'bookmark-1',
              book: 1,
              chapter: 1,
              verse: 1,
              version: 'LSG',
              date: Date.now(),
            },
          },
        },
      } as unknown as UserState
      const newState = reducer(loggedInState, onUserLogout())

      expect(newState.id).toBe('')
      expect(newState.email).toBe('')
      expect(newState.displayName).toBe('')
      expect(newState.bible.changelog).toEqual({ '2023-01-01': true })
      expect(newState.bible.bookmarks).toEqual({})
    })
  })

  describe('saveAllLogsAsSeen', () => {
    it('should mark all logs as seen', () => {
      const logs = [
        { date: '2023-01-01' },
        { date: '2023-01-02' },
      ] as unknown as import('~common/types').ChangelogItem[]
      const newState = reducer(initialState, saveAllLogsAsSeen(logs))
      expect((newState.bible.changelog as Record<string, boolean>)['2023-01-01']).toBe(true)
      expect((newState.bible.changelog as Record<string, boolean>)['2023-01-02']).toBe(true)
    })
  })

  describe('toggleCompareVersion', () => {
    it('should add version when not present', () => {
      const newState = reducer(initialState, toggleCompareVersion('OST'))
      expect(newState.bible.settings.compare['OST']).toBe(true)
    })

    it('should remove version when present', () => {
      const state = {
        ...initialState,
        bible: {
          ...initialState.bible,
          settings: {
            ...initialState.bible.settings,
            compare: { LSG: true, OST: true },
          },
        },
      } as UserState
      const newState = reducer(state, toggleCompareVersion('OST'))
      expect(newState.bible.settings.compare['OST']).toBeUndefined()
    })
  })

  describe('resetCompareVersion', () => {
    it('clears every comparison version', () => {
      const state = {
        ...initialState,
        bible: {
          ...initialState.bible,
          settings: {
            ...initialState.bible.settings,
            compare: { LSG: true, OST: true, KJV: true },
          },
        },
      } as UserState
      const newState = reducer(state, resetCompareVersion())
      expect(newState.bible.settings.compare).toEqual({})
      expect(newState.bible.settings.compareSelectionVersion).toBe(2)
    })
  })

  it('drops legacy automatic comparisons received from Firestore', () => {
    const remoteUserData = {
      id: 'user-123',
      email: 'test@example.com',
      displayName: '',
      photoURL: '',
      provider: 'email',
      bible: {
        settings: {
          ...initialState.bible.settings,
          compare: { LSG: true, KJV: true },
          compareSelectionVersion: undefined,
        },
      },
    }

    const newState = reducer(initialState, receiveLiveUpdates({ remoteUserData } as never))

    expect(newState.bible.settings.compare).toEqual({})
    expect(newState.bible.settings.compareSelectionVersion).toBe(2)
  })

  it('drops legacy automatic comparisons restored from a backup', () => {
    const newState = reducer(
      initialState,
      importData({
        bible: {
          settings: {
            ...initialState.bible.settings,
            compare: { LSG: true, KJV: true },
            compareSelectionVersion: undefined,
          },
        },
        studies: {},
      })
    )

    expect(newState.bible.settings.compare).toEqual({})
    expect(newState.bible.settings.compareSelectionVersion).toBe(2)
  })

  it('preserves explicit comparison versions from current backups', () => {
    const newState = reducer(
      initialState,
      importData({
        bible: {
          settings: {
            ...initialState.bible.settings,
            compare: { DBY: true, KJV: false },
            compareSelectionVersion: 2,
          },
        },
        studies: {},
      })
    )

    expect(newState.bible.settings.compare).toEqual({ DBY: true })
    expect(newState.bible.settings.compareSelectionVersion).toBe(2)
  })

  it('preserves an explicit selection after syncing to a legacy account and reloading', () => {
    const selected = reducer(initialState, toggleCompareVersion('DBY'))
    const changed = diff(initialState.bible.settings, selected.bible.settings) as Record<
      string,
      unknown
    >
    const write = buildCompareSettingsWrite(selected.bible.settings)
    // The local migration already stamped v2, so the generic diff omits that marker.
    expect(changed).not.toHaveProperty('compareSelectionVersion')
    expect(write.settings.compareSelectionVersion).toBe(2)
    expect(write.mergeFields).toContain('bible.settings.compare')
    expect(write.settings.compare).toEqual({ DBY: true })

    const reloaded = reducer(
      selected,
      receiveLiveUpdates({
        remoteUserData: {
          id: 'test-user',
          bible: { settings: { ...initialState.bible.settings, ...write.settings } },
        },
      } as never)
    )
    expect(reloaded.bible.settings.compare).toEqual({ DBY: true })
  })

  it('syncs an explicit empty comparison even when reset produces no local diff', () => {
    const reset = reducer(initialState, resetCompareVersion())
    const changed = diff(initialState.bible.settings, reset.bible.settings) as Record<
      string,
      unknown
    >
    const write = buildCompareSettingsWrite(reset.bible.settings)
    expect(changed).toEqual({})
    expect(write.settings).toEqual({ compare: {}, compareSelectionVersion: 2 })
    expect(write.mergeFields).toEqual([
      'bible.settings.compare',
      'bible.settings.compareSelectionVersion',
    ])
  })

  describe('addChangelog', () => {
    it('should add changelog entries and update lastSeen', () => {
      const changelogEntries: ChangelogItem[] = [
        {
          date: '2023-01-01',
          title: 'Update 1',
          title_en: 'Update 1',
          description: 'Description 1',
          description_en: 'Description 1',
          type: 'INFO',
        },
        {
          date: '2023-01-02',
          title: 'Update 2',
          title_en: 'Update 2',
          description: 'Description 2',
          description_en: 'Description 2',
          type: 'INFO',
        },
      ]
      const newState = reducer(initialState, addChangelog(changelogEntries))
      expect(newState.changelog.isLoading).toBe(false)
      expect(newState.changelog.data).toEqual(changelogEntries)
      expect(newState.changelog.lastSeen).toBeTruthy()
    })

    it('should append to existing changelog data', () => {
      const state = {
        ...initialState,
        changelog: {
          ...initialState.changelog,
          data: [{ date: '2023-01-01', title: 'Old' }],
        },
      } as UserState
      const newState = reducer(
        state,
        addChangelog([
          {
            date: '2023-01-02',
            title: 'New',
            title_en: 'New',
            description: 'Description',
            description_en: 'Description',
            type: 'INFO',
          },
        ])
      )
      expect(newState.changelog.data).toHaveLength(2)
    })
  })

  describe('getChangelogFail', () => {
    it('should set isLoading to false', () => {
      const newState = reducer(initialState, getChangelogFail())
      expect(newState.changelog.isLoading).toBe(false)
    })
  })

  describe('receiveSubcollectionUpdates', () => {
    it('preserves locally restored data when the initial snapshot only comes from cache', () => {
      const localState = createState({
        bible: {
          ...initialState.bible,
          bookmarks: {
            local: {
              id: 'local',
              name: 'Local bookmark',
              color: '#123456',
              book: 1,
              chapter: 1,
              verse: 1,
              version: 'LSG',
              date: 1,
            },
          },
        },
      })

      const nextState = reducer(
        localState,
        receiveSubcollectionUpdates({
          collection: 'bookmarks',
          data: {},
          changes: { added: {}, modified: {}, removed: [] },
          isInitialLoad: true,
          fromCache: true,
        })
      )

      expect(nextState.bible.bookmarks).toHaveProperty('local')
    })

    it('should update bookmarks collection', () => {
      const bookmarksData = {
        'bookmark-1': {
          id: 'bookmark-1',
          book: 1,
          chapter: 1,
          verse: 1,
          version: 'LSG',
          date: Date.now(),
        },
      }
      const newState = reducer(
        initialState,
        receiveSubcollectionUpdates({
          collection: 'bookmarks',
          data: bookmarksData,
          isInitialLoad: true,
        })
      )
      expect(newState.bible.bookmarks).toEqual(bookmarksData)
    })

    it('should update highlights collection', () => {
      const highlightsData = {
        '1-1-1': { color: 'yellow', tags: {}, date: Date.now() },
      }
      const newState = reducer(
        initialState,
        receiveSubcollectionUpdates({
          collection: 'highlights',
          data: highlightsData,
          isInitialLoad: true,
        })
      )
      expect(newState.bible.highlights).toEqual(highlightsData)
    })

    it('should update notes collection', () => {
      const notesData = {
        '1-1-1': { title: 'Test', description: 'Note', date: Date.now() },
      }
      const newState = reducer(
        initialState,
        receiveSubcollectionUpdates({ collection: 'notes', data: notesData, isInitialLoad: true })
      )
      expect(newState.bible.notes).toEqual(notesData)
    })

    it('should update links collection', () => {
      const linksData = {
        '1-1-1': { url: 'https://example.com', linkType: 'website', date: Date.now() },
      }
      const newState = reducer(
        initialState,
        receiveSubcollectionUpdates({ collection: 'links', data: linksData, isInitialLoad: true })
      )
      expect(newState.bible.links).toEqual(linksData)
    })

    it('should update tags collection', () => {
      const tagsData = {
        'tag-1': { id: 'tag-1', name: 'Test Tag', date: Date.now() },
      }
      const newState = reducer(
        initialState,
        receiveSubcollectionUpdates({ collection: 'tags', data: tagsData, isInitialLoad: true })
      )
      expect(newState.bible.tags).toEqual(tagsData)
    })

    it('should update strongsHebreu collection', () => {
      const strongsData = { H1: { title: 'Test' } }
      const newState = reducer(
        initialState,
        receiveSubcollectionUpdates({
          collection: 'strongsHebreu',
          data: strongsData,
          isInitialLoad: true,
        })
      )
      expect(newState.bible.strongsHebreu).toEqual(strongsData)
    })

    it('should update strongsGrec collection', () => {
      const strongsData = { G1: { title: 'Test' } }
      const newState = reducer(
        initialState,
        receiveSubcollectionUpdates({
          collection: 'strongsGrec',
          data: strongsData,
          isInitialLoad: true,
        })
      )
      expect(newState.bible.strongsGrec).toEqual(strongsData)
    })

    it('should update words collection', () => {
      const wordsData = { word1: { title: 'Test' } }
      const newState = reducer(
        initialState,
        receiveSubcollectionUpdates({ collection: 'words', data: wordsData, isInitialLoad: true })
      )
      expect(newState.bible.words).toEqual(wordsData)
    })

    it('should update naves collection', () => {
      const navesData = { nave1: { title: 'Test' } }
      const newState = reducer(
        initialState,
        receiveSubcollectionUpdates({ collection: 'naves', data: navesData, isInitialLoad: true })
      )
      expect(newState.bible.naves).toEqual(navesData)
    })
  })
})
