import { useAtomValue } from 'jotai/react'
import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { ScrollView as NativeScrollView } from 'react-native'
import { useSelector } from 'react-redux'
import Box, { HStack, TouchableBox, VStack } from '~common/ui/Box'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import { selectFontFamily } from '~redux/selectors/user'
import { resolveFontFamily } from '~themes/styleValues'
import ConfessionsPage from './components/ConfessionsPage'
import { Eyebrow, Note, RowsCard, SectionTitle } from './components/Section'
import ShareRow, { SHARE_ROW_TEXT_INSET } from './components/ShareRow'
import TraditionChips from './components/TraditionChips'
import TraditionPicker from './components/TraditionPicker'
import TraditionTags from './components/TraditionTags'
import { rankPositions } from './confessionsLogic'
import { confessionsViewpointAtom, useConfessions } from './useConfessions'

type Anchor = 'positions' | 'voices' | 'passages' | 'heart' | 'history'

/** A passage and the two ways it is read, opened in place. */
const Passage = ({
  reference,
  readings,
  names,
  initiallyOpen,
  readingFont,
}: {
  reference: string
  readings: [string, string]
  names: [string, string]
  initiallyOpen: boolean
  readingFont?: string
}) => {
  const [open, setOpen] = useState(initiallyOpen)
  return (
    <VStack>
      <TouchableBox
        onPress={() => setOpen(value => !value)}
        accessibilityLabel={reference}
        accessibilityState={{ expanded: open }}
        className="flex-row items-center px-[16px] py-[13px]"
      >
        <Text className="flex-1 text-[15px] font-semibold">{reference}</Text>
        <FeatherIcon name={open ? 'chevron-up' : 'chevron-down'} size={18} color="grey" />
      </TouchableBox>
      {open ? (
        <VStack className="px-[16px] pb-[14px] gap-[12px]">
          {readings.map((reading, index) => (
            <VStack key={index} className="gap-[2px]">
              <Text className="text-[12px] font-medium uppercase tracking-[1.2px] text-grey">
                {names[index]}
              </Text>
              <Text className="text-[16px] leading-[26px]" style={{ fontFamily: readingFont }}>
                {reading}
              </Text>
            </VStack>
          ))}
        </VStack>
      ) : null}
    </VStack>
  )
}

/** « Comprendre le débat »: each position explained, the passages and their readings, the history. */
export default function DebateScreen({ id }: { id: string }) {
  const { t } = useTranslation()
  const content = useConfessions()
  const viewpoint = useAtomValue(confessionsViewpointAtom)
  const readingFont = resolveFontFamily(useSelector(selectFontFamily))
  const scrollRef = useRef<NativeScrollView>(null)
  const anchors = useRef<Partial<Record<Anchor, number>>>({})
  const debate = content?.debates[id]
  const doctrine = content?.doctrines.find(item => item.id === id)
  const voiceItems = debate?.voices?.items ?? []
  const [voice, setVoice] = useState<string | null>(
    voiceItems.find(item => item.tradition === viewpoint)?.tradition ??
      voiceItems[0]?.tradition ??
      null
  )
  if (!content || !debate || !doctrine) return null

  const prose = { fontFamily: readingFont }
  const section = (anchor: Anchor, children: ReactNode) => (
    <Box
      onLayout={event => {
        anchors.current[anchor] = event.nativeEvent.layout.y
      }}
    >
      {children}
    </Box>
  )
  const toc: { anchor: Anchor; label: string }[] = [
    { anchor: 'positions', label: t('confessions.positions') },
    ...(debate.voices ? [{ anchor: 'voices' as const, label: debate.voices.toc }] : []),
    { anchor: 'passages', label: t('confessions.passages') },
    { anchor: 'heart', label: t('confessions.heart') },
    { anchor: 'history', label: t('confessions.history') },
  ]
  const selectedVoice = debate.voices?.items.find(item => item.tradition === voice)

  return (
    <ConfessionsPage title={debate.title} scrollRef={scrollRef}>
      <VStack className="gap-[6px] mx-[4px]">
        <Eyebrow>{content.groups[doctrine.group]}</Eyebrow>
        <Text className="text-[28px] leading-[36px]" style={prose}>
          {debate.title}
        </Text>
        <Text className="text-[16px] leading-[23px] text-grey">{debate.question}</Text>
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

      <Text className="text-[17px] leading-[29px] mt-[18px] mx-[4px]" style={prose}>
        {debate.intro}
      </Text>

      <Card className="mt-[18px] p-[16px] gap-[6px]">
        <Text className="text-[13px] font-semibold text-grey">{t('confessions.agreedByAll')}</Text>
        <Text className="text-[15px] leading-[22px]">{debate.common}</Text>
      </Card>

      {section(
        'positions',
        <>
          <SectionTitle>{t('confessions.positions')}</SectionTitle>
          <RowsCard inset={SHARE_ROW_TEXT_INSET}>
            {rankPositions(content, debate.positions).map(({ position, index, share }) => (
              <ShareRow
                key={index}
                share={share}
                atLeast={position.atLeast}
                title={position.label}
                highlighted={!!viewpoint && position.traditions.includes(viewpoint)}
                initiallyOpen
              >
                <VStack className="gap-[10px]">
                  {position.explanation ? (
                    <Text className="text-[16px] leading-[26px]" style={prose}>
                      {position.explanation}
                    </Text>
                  ) : null}
                  <TraditionTags
                    ids={position.traditions}
                    traditions={content.traditions}
                    highlighted={viewpoint}
                  />
                  {position.source ? (
                    <Text className="text-[13px] leading-[18px] text-grey">
                      {t('confessions.source', { source: position.source })}
                    </Text>
                  ) : null}
                </VStack>
              </ShareRow>
            ))}
          </RowsCard>
        </>
      )}

      {debate.voices
        ? section(
            'voices',
            <>
              <SectionTitle>{debate.voices.title}</SectionTitle>
              {debate.voices.intro ? (
                <Text className="text-[16px] leading-[26px] mb-[12px] mx-[4px]" style={prose}>
                  {debate.voices.intro}
                </Text>
              ) : null}
              <TraditionPicker
                label={t('confessions.tradition')}
                traditions={debate.voices.items.flatMap(
                  item =>
                    content.traditions.find(tradition => tradition.id === item.tradition) ?? []
                )}
                value={voice}
                onChange={id => id && setVoice(id)}
              />
              {selectedVoice ? (
                <Box className="mt-[12px]">
                  <RowsCard>
                    {debate.voices.rows.map(row => (
                      <VStack key={row.key} className="px-[16px] py-[12px] gap-[3px]">
                        <Text className="text-[12px] font-medium uppercase tracking-[1.2px] text-grey">
                          {row.label}
                        </Text>
                        <Text className="text-[15px] leading-[22px]">
                          {selectedVoice.cells[row.key]}
                        </Text>
                      </VStack>
                    ))}
                  </RowsCard>
                  {selectedVoice.source ? (
                    <Note>{t('confessions.source', { source: selectedVoice.source })}</Note>
                  ) : null}
                </Box>
              ) : null}
            </>
          )
        : null}

      {section(
        'passages',
        <>
          <SectionTitle>{t('confessions.passagesTitle')}</SectionTitle>
          <RowsCard>
            {debate.passages.map((passage, index) => (
              <Passage
                key={passage.reference}
                reference={passage.reference}
                readings={passage.readings}
                names={debate.readings}
                initiallyOpen={index === 0}
                readingFont={readingFont}
              />
            ))}
          </RowsCard>
          {debate.otherVerses ? (
            <Text className="mt-[10px] mx-[4px] text-[14px] leading-[21px] text-grey">
              <Text className="text-[14px] font-semibold text-grey">
                {t('confessions.otherVerses')}
              </Text>
              {debate.otherVerses}
            </Text>
          ) : null}
        </>
      )}

      {section(
        'heart',
        <>
          <SectionTitle>{t('confessions.heartTitle')}</SectionTitle>
          <VStack className="gap-[12px] mx-[4px]">
            {debate.heart.map((paragraph, index) => (
              <Text key={index} className="text-[17px] leading-[29px]" style={prose}>
                {paragraph}
              </Text>
            ))}
          </VStack>
        </>
      )}

      {section(
        'history',
        <>
          <SectionTitle>{t('confessions.history')}</SectionTitle>
          <RowsCard>
            {debate.history.map((event, index) => (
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
        </>
      )}

      <Box className="h-[24px]" />
    </ConfessionsPage>
  )
}
