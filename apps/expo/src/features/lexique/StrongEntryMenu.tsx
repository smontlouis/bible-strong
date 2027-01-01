import { useSetAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { MenuView, type MenuAction } from '~common/ui/MenuView'
import { useOpenInNewTab } from '~features/app-switcher/utils/useOpenInNewTab'
import {
  resourceShareMenuActions,
  runResourceShareAction,
  type ResourceShare,
} from '~features/share/resourceShare'
import type { StrongLexiconEntry } from '~features/resources/strongLexiconAccess'
import { useInsertInStudy } from '~features/studies/drag/useInsertInStudy'
import {
  INSERT_IN_STUDY,
  insertInStudyMenuAction,
} from '~features/studies/drag/insertInStudyMenuAction'
import { createEntityOperations } from '~features/studies/studyQuotes'
import { useOpenEntityRelations } from '~features/studyRelations/useOpenEntityRelations'
import generateUUID from '~helpers/generateUUID'
import { getStrongShareUrl } from '~helpers/publicSiteLinks'
import { createStrongIdentity } from '~helpers/strongIdentities'
import { unifiedTagsModalAtom } from '~state/app'
import type { StrongDetailRouteContext } from './strongDetailRoutes'
import { createStrongEntryEndpoint, createStrongStudyPayload } from './strongStudyPayload'
import { useStrongLexiconLanguage } from './useStrongLexiconLanguage'
type Props = {
  context: StrongDetailRouteContext
  entry: StrongLexiconEntry
}

const stripHtml = (value: string): string =>
  value
    .replace(/<br\s*\/?>/giu, '\n')
    .replace(/<[^>]+>/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()

const StrongEntryMenu = ({ context, entry }: Props) => {
  const { t } = useTranslation()
  const setUnifiedTagsModal = useSetAtom(unifiedTagsModalAtom)
  const openEntityRelations = useOpenEntityRelations()
  const openInNewTab = useOpenInNewTab()
  const { language, menuTitle, toggleLanguage } = useStrongLexiconLanguage()
  const stepStrongCode = entry.stepCode
  const stepStrongIdentity = createStrongIdentity(stepStrongCode, entry.language)
  const strongEndpoint = createStrongEntryEndpoint(entry)
  const insertInStudy = useInsertInStudy()

  const share: ResourceShare = {
    url: getStrongShareUrl(stepStrongCode, entry.language, language),
    text: () =>
      [
        `${stepStrongCode} — ${entry.gloss}`,
        `${entry.original} · ${entry.transliteration}`,
        entry.definitionHtml ? stripHtml(entry.definitionHtml) : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
  }

  const openTags = () => {
    setUnifiedTagsModal({
      mode: 'select',
      id: stepStrongCode,
      title: entry.gloss,
      entity: entry.language === 'greek' ? 'strongsGrec' : 'strongsHebreu',
    })
  }

  const openStrongInNewTab = () => {
    openInNewTab({
      id: `strong-${generateUUID()}`,
      title: entry.gloss,
      isRemovable: true,
      type: 'strong',
      data: {
        ...context,
        // The verse the word was pressed in; any book of its Testament otherwise.
        book: context.book ?? (entry.language === 'hebrew' ? 1 : 40),
        reference: stepStrongCode,
        identityKind: stepStrongIdentity.kind,
        identityCode: stepStrongCode,
      },
    })
  }

  return (
    <MenuView
      tabActions
      actions={
        [
          ...insertInStudyMenuAction(t, insertInStudy),
          { id: 'language', title: menuTitle, image: 'globe' },
          { id: 'tags', title: t('Étiquettes'), image: 'tag' },
          {
            id: 'relations',
            title: t('Éditer les relations'),
            image: 'arrow.triangle.merge',
          },
          ...resourceShareMenuActions(t, share),
          {
            id: 'open-tab',
            title: t('tab.openInNewTab'),
            image: 'arrow.up.forward.square',
          },
        ] as MenuAction[]
      }
      onPressAction={({ nativeEvent }) => {
        if (nativeEvent.event === INSERT_IN_STUDY) {
          insertInStudy?.(createEntityOperations(createStrongStudyPayload(entry)))
        }
        if (nativeEvent.event === 'language') toggleLanguage()
        if (nativeEvent.event === 'tags') openTags()
        if (nativeEvent.event === 'relations') openEntityRelations(strongEndpoint)
        runResourceShareAction(nativeEvent.event, share)
        if (nativeEvent.event === 'open-tab') openStrongInNewTab()
      }}
    >
      <Box className="overflow-hidden border-continuous flex-row items-center justify-center h-[54px] w-[54px]">
        <FeatherIcon name="more-vertical" size={18} />
      </Box>
    </MenuView>
  )
}

export default StrongEntryMenu
