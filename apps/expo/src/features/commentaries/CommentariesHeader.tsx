import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import Header from '~common/Header'
import type { SheetRef } from '~common/sheet'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { useOpenInNewTab } from '~features/app-switcher/utils/useOpenInNewTab'
import MenuView from '~features/commentaries/CommentaryMenu'
import generateUUID from '~helpers/generateUUID'
import { useTopBarArea } from '~helpers/useTopBarArea'
import type { CommentaryTab } from '~state/tabs'

/** The header of the commentaries of a verse, or of a chapter. */
export default function CommentariesHeader({
  title,
  hasBackButton,
  data,
  selectorRef,
}: {
  title: string
  hasBackButton?: boolean
  /** What a new Tab opened from here shows. */
  data: CommentaryTab['data']
  selectorRef: RefObject<SheetRef | null>
}) {
  const { t } = useTranslation()
  const topBar = useTopBarArea()
  const openInNewTab = useOpenInNewTab()
  return (
    <Box className="bg-canvas" style={{ paddingTop: topBar.top }}>
      <Header
        hasBackButton={hasBackButton}
        title={title}
        windowTitle={t('Commentaires')}
        windowSubTitle={title}
        rightComponent={
          <MenuView
            tabActions
            actions={[
              {
                id: 'choose-commentaries',
                title: t('commentaries.selector.title'),
                image: 'checkmark.square',
              },
              {
                id: 'open-tab',
                title: t('tab.openInNewTab'),
                image: 'arrow.up.forward.square',
              },
            ]}
            onPressAction={({ nativeEvent }) => {
              if (nativeEvent.event === 'choose-commentaries') selectorRef.current?.present()
              if (nativeEvent.event === 'open-tab') {
                openInNewTab({
                  id: `commentary-${generateUUID()}`,
                  title: t('tabs.new'),
                  isRemovable: true,
                  type: 'commentary',
                  data,
                })
              }
            }}
          >
            <Box className="overflow-hidden border-continuous flex-row items-center justify-center h-[54px] w-[54px]">
              <FeatherIcon name="more-vertical" size={18} />
            </Box>
          </MenuView>
        }
      />
    </Box>
  )
}
