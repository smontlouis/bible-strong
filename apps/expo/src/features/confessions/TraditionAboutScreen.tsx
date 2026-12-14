import { useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Linking, type ScrollView as NativeScrollView } from 'react-native'
import { useSelector } from 'react-redux'
import Box, { HStack, TouchableBox, VStack } from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { selectFontFamily } from '~redux/selectors/user'
import { resolveFontFamily } from '~themes/styleValues'
import ConfessionsPage from './components/ConfessionsPage'
import Monogram from './components/Monogram'
import { Note, RowsCard, SectionTitle } from './components/Section'
import TraditionChips from './components/TraditionChips'
import { useConfessions } from './useConfessions'

type Anchor = 'portrait' | 'center' | 'milestones' | 'life' | 'today' | 'texts'

/** « Connaître cette tradition »: who they are, told from their own texts, in the same sections for all. */
export default function TraditionAboutScreen({ id }: { id: string }) {
  const { t } = useTranslation()
  const content = useConfessions()
  const readingFont = resolveFontFamily(useSelector(selectFontFamily))
  const scrollRef = useRef<NativeScrollView>(null)
  const anchors = useRef<Partial<Record<Anchor, number>>>({})
  const tradition = content?.traditions.find(item => item.id === id)
  const about = tradition?.about
  if (!tradition || !about) return null

  const prose = { fontFamily: readingFont }
  const toc: { anchor: Anchor; label: string }[] = [
    { anchor: 'portrait', label: t('confessions.aboutPortrait') },
    { anchor: 'center', label: t('confessions.aboutCenter') },
    { anchor: 'milestones', label: t('confessions.aboutMilestones') },
    { anchor: 'life', label: t('confessions.aboutLife') },
    { anchor: 'today', label: t('confessions.aboutToday') },
    { anchor: 'texts', label: t('confessions.aboutTexts') },
  ]
  const section = (anchor: Anchor, children: ReactNode) => (
    <Box
      onLayout={event => {
        anchors.current[anchor] = event.nativeEvent.layout.y
      }}
    >
      <SectionTitle>{toc.find(item => item.anchor === anchor)?.label}</SectionTitle>
      {children}
    </Box>
  )
  const paragraphs = (items: string[]) => (
    <VStack className="gap-[12px] mx-[4px]">
      {items.map((paragraph, index) => (
        <Text key={index} className="text-[17px] leading-[29px]" style={prose}>
          {paragraph}
        </Text>
      ))}
    </VStack>
  )

  return (
    <ConfessionsPage title={tradition.name} scrollRef={scrollRef}>
      <VStack className="gap-[10px] mx-[4px]">
        <Monogram letters={tradition.monogram} large />
        <Text className="text-[28px] leading-[36px]" style={prose}>
          {tradition.name}
        </Text>
        <Text className="text-[16px] leading-[23px] text-grey">{tradition.description}</Text>
      </VStack>

      <Box className="mt-[14px]">
        <TraditionChips
          options={toc.map(item => ({ id: item.anchor, label: item.label }))}
          value={null}
          onChange={anchor => {
            const y = anchor ? anchors.current[anchor as Anchor] : undefined
            if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true })
          }}
        />
      </Box>

      {section('portrait', paragraphs(about.portrait))}
      {section('center', paragraphs(about.center))}
      {section(
        'milestones',
        <RowsCard>
          {about.milestones.map((event, index) => (
            <HStack key={index} className="px-[16px] py-[11px] gap-[12px]">
              <Text
                className="w-[64px] text-[14px] font-semibold"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {event.date}
              </Text>
              <Text className="flex-1 text-[15px] leading-[21px]">{event.text}</Text>
            </HStack>
          ))}
        </RowsCard>
      )}
      {section('life', paragraphs(about.life))}
      {section('today', paragraphs(about.today))}
      {section(
        'texts',
        <>
          <RowsCard>
            {about.texts.map(text => (
              <TouchableBox
                key={text.url}
                onPress={() => void Linking.openURL(text.url).catch(() => {})}
                accessibilityRole="link"
                accessibilityLabel={text.title}
                className="flex-row items-center px-[16px] py-[12px] gap-[12px]"
              >
                <VStack className="flex-1 gap-[2px]">
                  <Text className="text-[15px] leading-[21px] font-semibold">{text.title}</Text>
                  <Text className="text-[13px] leading-[18px] text-grey">{text.note}</Text>
                </VStack>
                <FeatherIcon name="external-link" size={16} color="grey" />
              </TouchableBox>
            ))}
          </RowsCard>
          <Note>{t('confessions.aboutSources', { sources: about.sources })}</Note>
        </>
      )}

      <Box className="h-[24px]" />
    </ConfessionsPage>
  )
}
