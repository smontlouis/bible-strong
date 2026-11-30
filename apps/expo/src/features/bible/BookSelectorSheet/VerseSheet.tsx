import { Sheet, SheetHeader, SheetScrollView, type SheetRef } from '~common/sheet'
import { useAtomValue } from 'jotai/react'
import { atom } from 'jotai/vanilla'
import React from 'react'
import { useTranslation } from 'react-i18next'
import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BibleTab, BibleTabActions, chapterReading } from 'src/state/tabs'
import { Book } from '~assets/bible_versions/books-desc'
import { Verse } from '~common/types'
import Box, { TouchableBox } from '~common/ui/Box'
import Text from '~common/ui/Text'
import { useOpenInNewTab } from '~features/app-switcher/utils/useOpenInNewTab'
import { useResourceAccess } from '~features/resources/resourceAccess'
import generateUUID from '~helpers/generateUUID'
import { useQuery } from '@tanstack/react-query'
import { bibleChapterQueryOptions } from '~features/resources/resourceQueries'
const ITEM_SIZE = 48
const ITEM_GAP = 10
const PADDING = 10

interface VerseSheetProps {
  sheetRef: React.RefObject<SheetRef | null>
  bookSelectorRef: React.RefObject<SheetRef | null>
  actions?: BibleTabActions
  data?: BibleTab['data']
}

export const tempSelectedBookAtom = atom<Book | null>(null)
export const tempSelectedChapterAtom = atom<number | null>(null)

const VerseSheet = ({ sheetRef, bookSelectorRef, actions, data }: VerseSheetProps) => {
  const { width: windowWidth } = useWindowDimensions()
  const { t } = useTranslation()
  const resources = useResourceAccess()
  const insets = useSafeAreaInsets()
  const openInNewTab = useOpenInNewTab()
  const tempSelectedBook = useAtomValue(tempSelectedBookAtom)
  const tempSelectedChapter = useAtomValue(tempSelectedChapterAtom)

  // The sheet can be narrower than the window: the grid takes the width it is given.
  const [sheetWidth, setSheetWidth] = React.useState(0)
  const MAX_WIDTH = Math.min(500, sheetWidth || windowWidth)

  const { selectedVersion: version } = data || {}
  const { setTempSelectedVerse, validateTempSelected } = actions || {}

  const { data: bibleChapterResult } = useQuery({
    ...bibleChapterQueryOptions(
      {
        book: tempSelectedBook?.Numero || 1,
        chapter: tempSelectedChapter || 1,
        version: version || 'LSG',
      },
      resources
    ),
    enabled: !!tempSelectedBook && !!tempSelectedChapter && !!version,
  })

  const verses = bibleChapterResult?.success ? bibleChapterResult.data.verses : undefined

  const handleSelect = (verse: Verse) => {
    setTempSelectedVerse?.(Number(verse.Verset))
    validateTempSelected?.()
    sheetRef.current?.dismiss()
    bookSelectorRef.current?.dismiss()
  }

  const handleLongPress = (verse: Verse) => {
    sheetRef.current?.dismiss()
    bookSelectorRef.current?.dismiss()

    if (!tempSelectedBook || !tempSelectedChapter || !data) {
      return
    }
    setTimeout(() => {
      openInNewTab(
        {
          id: `bible-${generateUUID()}`,
          title: t('tabs.new'),
          isRemovable: true,
          type: 'bible',
          data: {
            ...data,
            ...chapterReading,
            selectionMode: data?.selectionMode || 'list',
            selectedBook: tempSelectedBook,
            selectedChapter: tempSelectedChapter,
            selectedVerse: Number(verse.Verset),
            bookIntro: undefined,
          },
        },
        { autoRedirect: true }
      )
    }, 300)
  }

  // Every cell has the size it is drawn at, so a row holds exactly the cells counted for it.
  const availableWidth = MAX_WIDTH - PADDING * 2
  const itemsPerRow = Math.max(1, Math.floor((availableWidth + ITEM_GAP) / (ITEM_SIZE + ITEM_GAP)))
  const totalItemsWidth = itemsPerRow * ITEM_SIZE + (itemsPerRow - 1) * ITEM_GAP
  // Half a point of slack: Yoga wraps the last cell of a row that fills the width exactly.
  const horizontalMargin = Math.max(PADDING, (MAX_WIDTH - totalItemsWidth) / 2 - 0.5)

  return (
    <Sheet
      ref={sheetRef}
      snapPoints={[0.5]}
      header={<SheetHeader title={t('goToVerse')} centerTitle />}
    >
      <SheetScrollView
        onLayout={event => setSheetWidth(event.nativeEvent.layout.width)}
        contentContainerStyle={{
          paddingTop: 10,
          paddingBottom: insets.bottom,
          paddingHorizontal: horizontalMargin,
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: ITEM_GAP,
          maxWidth: MAX_WIDTH,
          alignSelf: 'center',
        }}
        showsVerticalScrollIndicator={false}
      >
        {verses?.map(verse => (
          <TouchableBox
            className="overflow-hidden border-continuous bg-opacity5 rounded-[8px] h-[48px] items-center justify-center"
            key={String(verse.Verset)}
            accessibilityActions={[
              {
                name: 'openNewTab',
                label: t('accessibility.openInNewTab'),
              },
            ]}
            accessibilityLabel={`${t('Verset')} ${verse.Verset}`}
            accessibilityRole="button"
            onPress={() => handleSelect(verse)}
            onLongPress={() => handleLongPress(verse)}
            onAccessibilityAction={event => {
              if (event.nativeEvent.actionName === 'openNewTab') {
                handleLongPress(verse)
              }
            }}
            style={{ width: ITEM_SIZE }}
          >
            <Box
              className="overflow-hidden border-continuous"
              style={{
                position: 'absolute',
                inset: 0,
                justifyContent: 'center',
                alignItems: 'center',
                display: 'flex',
              }}
            >
              <Text className="text-center">{verse.Verset}</Text>
            </Box>
          </TouchableBox>
        ))}
      </SheetScrollView>
    </Sheet>
  )
}

export default VerseSheet
