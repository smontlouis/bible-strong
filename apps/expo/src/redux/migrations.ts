import blackColors from '~themes/blackColors'
import defaultColors from '~themes/colors'
import darkColors from '~themes/darkColors'
import mauveColors from '~themes/mauveColors'
import natureColors from '~themes/natureColors'
import nightColors from '~themes/nightColors'
import sepiaColors from '~themes/sepiaColors'
import sunsetColors from '~themes/sunsetColors'
import { RootState } from './modules/reducer'
import {
  normalizeRelation,
  mergeRelationsWithSystemBackfill,
  dedupeRelationsByDuplicateKey,
  rebuildRelationIndexes,
  rebuildRelationPairs,
  type RelationEndpoint,
  type RelationsObj,
} from '~features/studyRelations/domain'
import { migrateLegacyBibleVersionId } from '../migrations/legacyBibleVersionMigration'
import { normalizeCompareSelection } from './compareSelectionMigration'
import { pickStoredThemeColors } from '~themes/themePalette'
import { isStrongBibleInReadingLanguage } from '~helpers/strongBiblePublications'
import {
  getDefaultCommentarySelection,
  normalizeCommentarySelection,
} from '~features/commentaries/commentarySelection'

type LegacyRootState = RootState & {
  bible?: Record<string, unknown>
  user: RootState['user'] & {
    bible: RootState['user']['bible'] & {
      relations?: RelationsObj
    }
  }
}

const migrateRelations = (state: LegacyRootState): RootState => {
  const existingRelations = state.user.bible.relations ?? {}
  const normalizedRelations = Object.values(existingRelations).reduce((result, relation) => {
    try {
      const normalized = normalizeRelation(relation)
      result[normalized.id] = normalized
    } catch (error) {
      console.warn('[ReduxMigration] Skipping invalid relation during migration', {
        relationId: relation?.id,
        error,
      })
    }
    return result
  }, {} as RelationsObj)
  const relations = dedupeRelationsByDuplicateKey(
    mergeRelationsWithSystemBackfill({
      relations: normalizedRelations,
      notes: state.user.bible.notes,
      links: state.user.bible.links,
      wordAnnotations: state.user.bible.wordAnnotations,
    })
  )

  return {
    ...state,
    user: {
      ...state.user,
      bible: {
        ...state.user.bible,
        relations,
        relationIndex: rebuildRelationIndexes(relations),
        relationPairs: rebuildRelationPairs(relations),
      },
    },
  } as RootState
}

const migrateVersionedRecords = <T extends Record<string, unknown>>(records: T): T =>
  Object.fromEntries(
    Object.entries(records).map(([key, value]) => [
      key,
      value && typeof value === 'object' && 'version' in value && typeof value.version === 'string'
        ? { ...value, version: migrateLegacyBibleVersionId(value.version) }
        : value,
    ])
  ) as T

const migrateRelationEndpoint = (endpoint: RelationEndpoint): RelationEndpoint =>
  endpoint.type === 'verse' && endpoint.version
    ? { ...endpoint, version: migrateLegacyBibleVersionId(endpoint.version) }
    : endpoint

const migrateVersionedRelations = (relations: RelationsObj): RelationsObj =>
  Object.fromEntries(
    Object.entries(relations).map(([id, relation]) => [
      id,
      {
        ...relation,
        endpoints: relation.endpoints.map(migrateRelationEndpoint) as typeof relation.endpoints,
      },
    ])
  )

export default {
  // Added 'press' in 'settings'
  0: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            press: 'shortPress',
          },
        },
      },
    }
  },
  1: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          changelog: {},
        },
      },
    }
  },
  2: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            notesDisplay: 'inline',
          },
        },
      },
    }
  },
  3: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          studies: {},
          tags: {},
        },
      },
    }
  },
  4: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        id: '',
      },
    }
  },
  5: (state: RootState) => {
    const legacyState = state as LegacyRootState
    return {
      ...state,
      bible: {
        ...legacyState.bible,
      },
    }
  },
  6: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            colors: {
              default: defaultColors,
              dark: darkColors,
            },
          },
        },
      },
    }
  },
  7: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          history: [],
        },
      },
    }
  },
  8: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        notifications: {
          verseOfTheDay: '07:00',
        },
      },
    }
  },
  9: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            commentsDisplay: false,
          },
        },
      },
    }
  },
  10: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            colors: {
              default: {
                color1: state.user.bible.settings.colors.default?.color1,
                color2: state.user.bible.settings.colors.default?.color2,
                color3: state.user.bible.settings.colors.default?.color3,
                color4: state.user.bible.settings.colors.default?.color4,
                color5: state.user.bible.settings.colors.default?.color5,
              },
              dark: {
                color1: state.user.bible.settings.colors.dark?.color1,
                color2: state.user.bible.settings.colors.dark?.color2,
                color3: state.user.bible.settings.colors.dark?.color3,
                color4: state.user.bible.settings.colors.dark?.color4,
                color5: state.user.bible.settings.colors.dark?.color5,
              },
            },
          },
        },
      },
    }
  },
  11: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            compare: { LSG: true },
          },
        },
      },
    }
  },
  12: (state: RootState) => {
    const legacyState = state as LegacyRootState
    return {
      ...state,
      bible: {
        ...legacyState.bible,
      },
    }
  },
  13: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        notifications: {
          ...state.user.notifications,
          notificationId: '',
        },
      },
    }
  },
  14: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        changelog: {
          isLoading: true,
          lastSeen: 0,
          data: [],
        },
        needsUpdate: {},
      },
    }
  },
  15: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        fontFamily: '',
      },
    }
  },
  16: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        isLoading: false,
      },
    }
  },
  17: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        isFirstTime: true,
      },
    }
  },
  18: (state: RootState) => {
    const legacyState = state as LegacyRootState
    return {
      ...state,
      bible: {
        ...legacyState.bible,
        parallelVersions: [],
      },
    }
  },
  19: (state: RootState) => {
    return {
      ...state,
      plan: {
        ...state.plan,
        onlineStatus: 'Idle',
      },
    }
  },
  20: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          strongsHebreu: {},
          strongsGrec: {},
          words: {},
          naves: {},
        },
      },
    }
  },
  21: (state: RootState) => {
    const legacyState = state as LegacyRootState
    return {
      ...state,
      user: {
        ...state.user,
        subscription: undefined,
      },
      bible: {
        ...legacyState.bible,
        selectionMode: 'grid',
      },
    }
  },
  22: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            colors: {
              ...state.user.bible.settings.colors,
              black: blackColors,
            },
          },
        },
      },
    }
  },
  23: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            colors: {
              ...state.user.bible.settings.colors,
              sepia: sepiaColors,
            },
          },
        },
      },
    }
  },
  24: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            preferredColorScheme: 'auto',
            preferredLightTheme: 'default',
            preferredDarkTheme: 'dark',
            colors: {
              ...state.user.bible.settings.colors,
              nature: natureColors,
              sunset: sunsetColors,
              mauve: mauveColors,
              night: nightColors,
            },
          },
        },
        quota: {
          bibleSearch: {
            remaining: 10,
            lastDate: 0,
          },
          timelineSearch: {
            remaining: 10,
            lastDate: 0,
          },
          translateComments: {
            remaining: 10,
            lastDate: 0,
          },
        },
      },
    } as RootState
  },
  25: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        isLoading: true,
      },
    }
  },
  26: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        lastSeen: undefined,
      },
    }
  },
  // Remove 'bible' from state (where all the bible selectors state were)
  27: ({ bible: _bible, ...state }: LegacyRootState) => {
    return state
  },
  28: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            shareVerses: {
              hasVerseNumbers: true,
              hasInlineVerses: true,
              hasQuotes: true,
              hasAppName: true,
            },
          },
        },
      },
    }
  },
  29: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            lineHeight: 'normal',
          },
        },
      },
    }
  },
  30: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            customHighlightColors: [],
            defaultColorNames: {},
          },
        },
      },
    }
  },
  31: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          wordAnnotations: state.user.bible.wordAnnotations ?? {},
        },
      },
    }
  },
  32: (state: RootState) => {
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            redWordsDisplay: true,
          },
        },
      },
    }
  },
  33: (state: RootState) => migrateRelations(state as LegacyRootState),
  34: (state: RootState) => {
    const notesDisplay = state.user.bible.settings.notesDisplay
    const linksDisplay = state.user.bible.settings.linksDisplay
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            relationsDisplay:
              notesDisplay === 'block' || linksDisplay === 'block' ? 'block' : 'inline',
          },
        },
      },
    }
  },
  35: (state: RootState) => {
    const relations = dedupeRelationsByDuplicateKey(state.user.bible.relations ?? {})
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          relations,
          relationIndex: rebuildRelationIndexes(relations),
          relationPairs: rebuildRelationPairs(relations),
        },
      },
    }
  },
  36: (state: RootState) => {
    const settings = state.user.bible.settings
    const bookmarks = migrateVersionedRecords(state.user.bible.bookmarks)
    const highlights = migrateVersionedRecords(state.user.bible.highlights)
    const notes = migrateVersionedRecords(state.user.bible.notes)
    const links = migrateVersionedRecords(state.user.bible.links)
    const wordAnnotations = migrateVersionedRecords(state.user.bible.wordAnnotations)
    const relations = dedupeRelationsByDuplicateKey(
      mergeRelationsWithSystemBackfill({
        relations: migrateVersionedRelations(state.user.bible.relations ?? {}),
        notes,
        links,
        wordAnnotations,
      })
    )
    const compare = Object.fromEntries(
      Object.entries(settings.compare).map(([versionId, enabled]) => [
        migrateLegacyBibleVersionId(versionId),
        enabled,
      ])
    )
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          bookmarks,
          highlights,
          notes,
          links,
          wordAnnotations,
          relations,
          relationIndex: rebuildRelationIndexes(relations),
          relationPairs: rebuildRelationPairs(relations),
          settings: {
            ...settings,
            defaultBibleVersion: settings.defaultBibleVersion
              ? migrateLegacyBibleVersionId(settings.defaultBibleVersion)
              : settings.defaultBibleVersion,
            defaultStrongBibleVersionId: settings.defaultStrongBibleVersionId
              ? (migrateLegacyBibleVersionId(
                  settings.defaultStrongBibleVersionId
                ) as typeof settings.defaultStrongBibleVersionId)
              : settings.defaultStrongBibleVersionId,
            compare,
          },
        },
      },
    }
  },
  37: (state: RootState) => ({
    ...state,
    user: {
      ...state.user,
      bible: {
        ...state.user.bible,
        settings: {
          ...state.user.bible.settings,
          ...normalizeCompareSelection(state.user.bible.settings),
        },
      },
    },
  }),
  38: (state: RootState) => {
    const selection = normalizeCommentarySelection(
      state.user.bible.settings.commentarySelection ?? getDefaultCommentarySelection()
    )
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: {
            ...state.user.bible.settings,
            commentarySelection: selection,
          },
        },
      },
    } as RootState
  },
  // The palettes now come from code, so that a change of a theme reaches every reader; the
  // store keeps only the default highlight colours repainted per theme.
  39: (state: RootState) => ({
    ...state,
    user: {
      ...state.user,
      bible: {
        ...state.user.bible,
        settings: {
          ...state.user.bible.settings,
          colors: pickStoredThemeColors(state.user.bible.settings?.colors),
        },
      },
    },
  }),
  // The « Default Strong Bible » was LSG for everyone, whatever their language: English readers
  // got French concordances in the lexicon (#608). A Strong default of the other language than the
  // reading Bible is dropped; the app then reads the one of the reading Bible's language.
  40: (state: RootState) => {
    const settings = state.user.bible.settings
    const { defaultBibleVersion, defaultStrongBibleVersionId } = settings ?? {}
    if (
      !defaultBibleVersion ||
      !defaultStrongBibleVersionId ||
      isStrongBibleInReadingLanguage(defaultStrongBibleVersionId, defaultBibleVersion)
    ) {
      return state
    }
    const { defaultStrongBibleVersionId: _dropped, ...rest } = settings
    return {
      ...state,
      user: {
        ...state.user,
        bible: {
          ...state.user.bible,
          settings: rest,
        },
      },
    } as RootState
  },
}
