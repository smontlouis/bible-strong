import { Image } from 'expo-image'
import format from 'date-fns/format'
import { useAtom } from 'jotai/react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform } from 'react-native'
import Sheet from '~common/ContextualPanel/ContextualSheet'
import { SheetFooter, SheetScrollView, type SheetRef } from '~common/sheet'
import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import Text from '~common/ui/Text'
import { getDateLocale } from '~helpers/languageUtils'
import useLanguage from '~helpers/useLanguage'
import { newsCoverSource } from './newsCovers'
import { newsText } from './newsLogic'
import { openNewsMessageAtom } from './newsStore'
import NewsMarkdown from './NewsMarkdown'
import { useMarkNewsSeen, useNews } from './useNews'
import { useOpenNewsLink } from './useOpenNewsLink'

/** A message shown whole: its illustration, its text and its button. Opening it counts as seen. */
export default function NewsMessageSheet() {
  const { t } = useTranslation()
  const lang = useLanguage()
  const ref = useRef<SheetRef>(null)
  const [openId, setOpenId] = useAtom(openNewsMessageAtom)
  const entries = useNews()
  const markSeen = useMarkNewsSeen()
  const openLink = useOpenNewsLink()
  const entry = entries.find(item => item.id === openId)
  const coverSource = newsCoverSource(entry?.cover)

  useEffect(() => {
    if (!entry) return
    markSeen([entry])
    ref.current?.present()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry?.id])

  const cta = entry?.cta
  return (
    <Sheet
      ref={ref}
      snapPoints={[1]}
      panelCentered
      panelFlush
      panelWidth={560}
      panelTitle={t('news.message')}
      onDismiss={() => setOpenId(null)}
      footer={
        cta
          ? props => (
              <SheetFooter {...props}>
                <Button
                  fullWidth
                  onPress={() => {
                    ref.current?.dismiss()
                    openLink(cta.link)
                  }}
                >
                  {newsText(cta.label, lang)}
                </Button>
              </SheetFooter>
            )
          : undefined
      }
    >
      {entry ? (
        <SheetScrollView>
          {coverSource ? (
            <Image
              source={coverSource}
              contentFit="cover"
              contentPosition="top"
              // A wide window shows more of the text beside a lower picture.
              style={{ width: '100%', aspectRatio: Platform.OS === 'web' ? 2.6 : 1.9 }}
              accessibilityIgnoresInvertColors
            />
          ) : null}
          <Box className="px-[20px] pt-[18px] pb-[28px]">
            <Text className="text-grey text-[13px]">
              {format(entry.publishedAt, 'd MMMM yyyy', { locale: getDateLocale(lang) })}
            </Text>
            {entry.title ? (
              <Text className="font-bold text-[24px] leading-[30px] mt-[4px] mb-[14px]">
                {newsText(entry.title, lang)}
              </Text>
            ) : null}
            <NewsMarkdown markdown={newsText(entry.body, lang)} />
          </Box>
        </SheetScrollView>
      ) : (
        <Box accessibilityLabel={t('news.title')} />
      )}
    </Sheet>
  )
}
