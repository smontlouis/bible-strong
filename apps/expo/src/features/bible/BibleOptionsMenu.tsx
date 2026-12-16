import { MenuView, type MenuAction } from '~common/ui/MenuView'
import { useRef, type ComponentProps } from 'react'
import { useSetAtom } from 'jotai/react'
import { useTranslation } from 'react-i18next'
import { useReadingModeAvailable } from '~helpers/useBookPose'
import { readingModeAtom } from '~state/readingMode'
import ContextualSheet from '~common/ContextualPanel/ContextualSheet'
import { SheetHeader, type SheetRef } from '~common/sheet'
import InlineCommentarySettings, {
  InlineCommentaryManageAction,
} from '~features/commentaries/InlineCommentarySettings'
import CommentarySelectorSheet from '~features/commentaries/CommentarySelectorSheet'
import { useInlineCommentaryMenuAction } from '~features/commentaries/useInlineCommentaryMenuAction'
type Props = ComponentProps<typeof MenuView> & {
  bookNumber: number
  chapter: number
  version: string
  /** The inline commentaries apply to a chapter: a Book introduction does not offer them. */
  withInlineCommentaries?: boolean
  /** The tab's reader offers reading mode, where the screen lets it (not a sheet's). */
  withReadingMode?: boolean
}
export default function BibleOptionsMenu({
  bookNumber: _book,
  chapter: _chapter,
  version: _version,
  withInlineCommentaries = true,
  withReadingMode = false,
  actions,
  onPressAction,
  ...props
}: Props) {
  const { t } = useTranslation()
  const inlineSheet = useRef<SheetRef>(null)
  const manageSheet = useRef<SheetRef>(null)
  const action = useInlineCommentaryMenuAction()
  const manage = () => manageSheet.current?.present()
  const readingModeAvailable = useReadingModeAvailable()
  const setReadingMode = useSetAtom(readingModeAtom)
  const readingModeAction: MenuAction = {
    id: 'reading-mode',
    title: t('bible.readingMode.enter'),
    image: 'book',
  }
  const menuActions = [...actions]
  if (withInlineCommentaries) menuActions.splice(1, 0, action)
  // Under the commentaries, on a large landscape screen.
  if (withReadingMode && readingModeAvailable)
    menuActions.splice(withInlineCommentaries ? 2 : 1, 0, readingModeAction)
  return (
    <>
      <MenuView
        {...props}
        actions={menuActions}
        onPressAction={event => {
          if (event.nativeEvent.event === action.id) inlineSheet.current?.present()
          else if (event.nativeEvent.event === readingModeAction.id) setReadingMode(true)
          else onPressAction?.(event)
        }}
      />
      <ContextualSheet
        ref={inlineSheet}
        header={
          <SheetHeader
            title={t('inlineCommentary.title')}
            rightComponent={<InlineCommentaryManageAction onPress={manage} />}
          />
        }
      >
        <InlineCommentarySettings onManage={manage} />
      </ContextualSheet>
      <CommentarySelectorSheet sheetRef={manageSheet} />
    </>
  )
}
