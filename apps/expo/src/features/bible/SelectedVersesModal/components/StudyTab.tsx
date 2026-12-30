import { resolveUniverseColors } from '~themes/universeColors'
import { useTheme } from '~themes/ThemeProvider'
import { useTranslation } from 'react-i18next'
import ActionsLayout from './ActionsLayout'
import ActionItem from './ActionItem'
import { formatShortcut } from '~features/keyboard-shortcuts/keymap'
import type { ActionItemProps } from '../types'

interface StudyActionsParams {
  /** Holds the selected verses in the reader's focus, where their study gathers (ADR-0088). */
  onPinVerses: () => void
  hasFocus: boolean
  showStrongDetail: () => void
  showDictionaryDetail: () => void
  onOpenNave: () => void
  onOpenReferences: () => void
  openCommentariesScreen: () => void
  compareVerses: () => void
  moreThanOneVerseSelected: boolean
}

type StudyTabProps = StudyActionsParams & { screenWidth: number }

export type StudyAction = ActionItemProps & {
  id: 'focus' | 'lexicon' | 'dictionary' | 'topics' | 'references' | 'commentary' | 'compare'
}

/** The ways to study verses, in the order of the sheet and of the desktop bar. */
export const useStudyActions = ({
  onPinVerses,
  hasFocus,
  showStrongDetail,
  showDictionaryDetail,
  onOpenNave,
  onOpenReferences,
  openCommentariesScreen,
  compareVerses,
  moreThanOneVerseSelected,
}: StudyActionsParams): StudyAction[] => {
  const { t } = useTranslation()
  const { colors } = useTheme()
  return [
    // The door to the whole study comes first, as one tile among the others.
    {
      id: 'focus',
      name: 'zoom-in',
      label: t('Approfondir'),
      onPress: onPinVerses,
      isActive: hasFocus,
      shortcut: formatShortcut('focus'),
    },
    {
      id: 'lexicon',
      svgSource: require('~assets/images/tab-icons/lexique.svg'),
      tintColor: resolveUniverseColors(colors, 'strong').foreground,
      label: t('Lexique'),
      onPress: showStrongDetail,
      disabled: moreThanOneVerseSelected,
      shortcut: formatShortcut('lexicon'),
    },
    {
      id: 'dictionary',
      svgSource: require('~assets/images/tab-icons/dictionary.svg'),
      tintColor: resolveUniverseColors(colors, 'dictionary').foreground,
      label: t('Dictionnaire'),
      onPress: showDictionaryDetail,
      disabled: moreThanOneVerseSelected,
      shortcut: formatShortcut('dictionary'),
    },
    {
      id: 'topics',
      svgSource: require('~assets/images/tab-icons/nave.svg'),
      tintColor: resolveUniverseColors(colors, 'nave').foreground,
      label: t('Thèmes'),
      onPress: onOpenNave,
      disabled: moreThanOneVerseSelected,
      shortcut: formatShortcut('topics'),
    },
    {
      id: 'references',
      svgSource: require('~assets/images/tab-icons/references.svg'),
      tintColor: resolveUniverseColors(colors, 'references').foreground,
      label: t('Références'),
      onPress: onOpenReferences,
      disabled: moreThanOneVerseSelected,
      shortcut: formatShortcut('references'),
    },
    {
      id: 'commentary',
      svgSource: require('~assets/images/tab-icons/comment.svg'),
      tintColor: resolveUniverseColors(colors, 'commentary').foreground,
      label: t('Commentaire'),
      onPress: openCommentariesScreen,
      disabled: moreThanOneVerseSelected,
      shortcut: formatShortcut('commentary'),
    },
    {
      id: 'compare',
      name: 'layers',
      label: t('Comparer'),
      onPress: compareVerses,
      shortcut: formatShortcut('compare'),
    },
  ]
}

const StudyTab = ({ screenWidth, ...params }: StudyTabProps) => (
  <ActionsLayout width={screenWidth}>
    {useStudyActions(params).map(({ id, ...action }) => (
      <ActionItem key={id} {...action} />
    ))}
  </ActionsLayout>
)

export default StudyTab
