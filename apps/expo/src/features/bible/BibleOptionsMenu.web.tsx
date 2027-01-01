import InlineCommentarySettings, {
  InlineCommentaryManageAction,
} from '~features/commentaries/InlineCommentarySettings'
import { useInlineCommentaryMenuAction } from '~features/commentaries/useInlineCommentaryMenuAction'
import CommentarySelectorSheet, {
  type CommentaryProjection,
} from '~features/commentaries/CommentarySelectorSheet'
import CommentarySourceDetails from '~features/commentaries/CommentarySourceDetails'
import CommentaryOfflineDetails from '~features/commentaries/CommentaryOfflineDetails'
import Box from '~common/ui/Box'
import { supportsOfflineCopies } from '~desktop/isDesktop'
import HeaderAction from '~common/ContextualPanel/HeaderAction'
import { useBibleBookmarkScreens } from '~features/bookmarks/useBibleBookmarkScreens'
import ColorPickerModal from '~common/ColorPickerModal'
import BibleShareOptionsScreen from '~features/settings/BibleShareOptionsScreen'
import { useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { MenuView } from '~common/ui/MenuView'
import ContextualPanel from '~common/ContextualPanel'
import PanelAction from '~common/ContextualPanel/PanelAction'
import { TabLayoutPanelActions } from '~common/ContextualPanel/TabLayoutPanelActions.web'
import BibleParamsModal from './BibleParamsModal'
import BibleFontList from './BibleFontList'
import PassageExportSheet from './passageExport/PassageExportSheet'
import type { VersionCode } from '~state/tabs'
import { useSetAtom } from 'jotai/react'
import { useReadingModeAvailable } from '~helpers/useBookPose'
import { readingModeAtom } from '~state/readingMode'
type Props = ComponentProps<typeof MenuView> & {
  bookNumber: number
  chapter: number
  version: string
  /** The inline commentaries apply to a chapter: a Book introduction does not offer them. */
  withInlineCommentaries?: boolean
  /** The tab's reader offers reading mode, where the window lets it (not a sheet's). */
  withReadingMode?: boolean
}
export default function BibleOptionsMenu({
  bookNumber,
  chapter,
  version,
  withInlineCommentaries = true,
  withReadingMode = false,
  actions: suppliedActions,
  onPressAction,
  children,
  accessibilityLabel,
}: Props) {
  const { t } = useTranslation()
  const inlineAction = useInlineCommentaryMenuAction()
  const actions = [...suppliedActions]
  if (withInlineCommentaries) actions.splice(1, 0, inlineAction)
  // The web has no route for reading mode: the workspace's reader fills the window (WorkspaceLayout).
  const readingModeAvailable = useReadingModeAvailable()
  const setReadingMode = useSetAtom(readingModeAtom)
  if (withReadingMode && readingModeAvailable)
    actions.splice(withInlineCommentaries ? 2 : 1, 0, {
      id: 'reading-mode',
      title: t('bible.readingMode.enter'),
    })
  const [commentaryDetails, setCommentaryDetails] = useState<CommentaryProjection>()
  const bookmarkPanel = useBibleBookmarkScreens(bookNumber, chapter, version)
  const icons = {
    params: 'type',
    'inline-commentaries': 'message-square',
    parallel: 'columns',
    history: 'clock',
    bookmark: 'bookmark',
    export: 'share',
    'share-link': 'link',
    'open-tab': 'external-link',
    'reading-mode': 'book-open',
  } as const
  return (
    <ContextualPanel
      commands={{
        actions,
        select: (id, nav) => {
          if (id === 'bookmark') {
            bookmarkPanel.prepare()
            nav.open('bookmark')
          } else if (id === 'params' || id === 'export' || id === 'inline-commentaries')
            nav.open(id)
          else if (id === 'reading-mode') setReadingMode(true)
          else onPressAction?.({ nativeEvent: { event: id } })
        },
      }}
      width={430}
      accessibilityLabel={accessibilityLabel || t('accessibility.bibleOptions')}
      trigger={children}
      initialScreen="actions"
      screens={{
        ...bookmarkPanel.screens,
        actions: {
          width: 340,
          title: t('accessibility.bibleOptions'),
          content: nav => (
            <>
              {actions
                ?.filter(action => !action.attributes?.hidden)
                .map(action => (
                  <PanelAction
                    key={action.id}
                    label={action.title}
                    icon={icons[action.id as keyof typeof icons]}
                    nested={
                      action.id === 'params' ||
                      action.id === 'export' ||
                      action.id === 'bookmark' ||
                      action.id === 'inline-commentaries'
                    }
                    onPress={() => {
                      if (action.id === 'bookmark') {
                        bookmarkPanel.prepare()
                        nav.open('bookmark')
                      } else if (
                        action.id === 'params' ||
                        action.id === 'export' ||
                        action.id === 'inline-commentaries'
                      )
                        nav.open(action.id)
                      else if (action.id === 'reading-mode') {
                        nav.close()
                        setReadingMode(true)
                      } else {
                        nav.close()
                        onPressAction?.({ nativeEvent: { event: action.id } } as Parameters<
                          NonNullable<Props['onPressAction']>
                        >[0])
                      }
                    }}
                  />
                ))}
              <TabLayoutPanelActions navigation={nav} />
            </>
          ),
        },
        params: {
          title: t('Police et paramêtres'),
          content: nav => (
            <BibleParamsModal
              inline
              onClose={nav.close}
              onFonts={() => nav.open('fonts')}
              onPalette={() => nav.open('palette')}
              onShareOptions={() => nav.open('share-options')}
            />
          ),
        },
        'inline-commentaries': {
          title: t('inlineCommentary.title'),
          content: nav => (
            <>
              <HeaderAction>
                <InlineCommentaryManageAction onPress={() => nav.open('commentary-sources')} />
              </HeaderAction>
              <InlineCommentarySettings onManage={() => nav.open('commentary-sources')} />
            </>
          ),
        },
        'commentary-sources': {
          title: t('commentaries.selector.title'),
          width: 500,
          content: nav => (
            <CommentarySelectorSheet
              inline
              onOpenDetails={projection => {
                setCommentaryDetails(projection)
                nav.open('commentary-details')
              }}
            />
          ),
        },
        'commentary-details': {
          title: commentaryDetails?.entry.title ?? t('Commentaires'),
          // The desktop app installs commentaries: its panel offers what the mobile sheet does.
          content: () =>
            !commentaryDetails ? null : supportsOfflineCopies ? (
              <Box className="px-[20px] pt-[16px] pb-[24px]">
                <CommentaryOfflineDetails projection={commentaryDetails} />
              </Box>
            ) : (
              <CommentarySourceDetails projection={commentaryDetails} />
            ),
        },
        fonts: {
          title: t('Polices'),
          content: nav => <BibleFontList onSelect={nav.back} />,
        },
        palette: { title: t('Palette de couleurs'), content: () => <ColorPickerModal inline /> },
        'share-options': {
          title: t('bible.settings.shareOptions'),
          content: () => <BibleShareOptionsScreen inline />,
        },
        export: {
          title: t('passageExport.title'),
          content: () => (
            <PassageExportSheet
              inline
              sourceType="chapter"
              bookNumber={bookNumber}
              chapterNumber={chapter}
              version={version as VersionCode}
            />
          ),
        },
      }}
    />
  )
}
