import type { HelpCard, HelpCardId, HelpNeed, HelpPlace } from '@bible-strong/help-guide'
import { useLocalSearchParams, useRouter } from 'expo-router'
import type { ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform } from 'react-native'
import Box from '~common/ui/Box'
import Button from '~common/ui/Button'
import Card from '~common/ui/Card'
import { FeatherIcon } from '~common/ui/Icon'
import ListSection from '~common/ui/ListSection'
import SplitColumns from '~common/ui/SplitColumns'
import Text from '~common/ui/Text'
import { useWidePage } from '~common/ui/useWidePage'
import { SPLIT_SIDE_WIDTH, splitPageWidth } from '~common/ui/widePage'
import GestureDemo from '~features/feature-onboarding/demos/GestureDemo'
import { supportsOfflineCopies } from '~desktop/isDesktop'
import { ASSISTANT_PATH } from '~features/study-assistant/assistantSheetContext'
import { openAssistant } from '~features/study-assistant/returnToAssistant'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import HelpCardRow from './HelpCardRow'
import { HelpFilm, HelpPicture } from './HelpMedia'
import HelpPage from './HelpPage'
import HelpText from './HelpText'
import { HELP_CARD_DEMOS, HELP_CARD_PATHS } from './helpGuideApp'
import { findHelpCard, useHelpGuide } from './useHelpGuide'

const TEXT_WIDTH = 560

/** The page a card opens here: a browser keeps no Offline copy and saves no file (ADR-0107). */
const helpCardPath = (id: HelpCardId) => {
  if (id === 'offline' && !supportsOfflineCopies) return undefined
  if (id === 'backup' && Platform.OS === 'web') return undefined
  return HELP_CARD_PATHS[id]
}

type IconName = ComponentProps<typeof FeatherIcon>['name']

const PLACES: Record<HelpPlace, { icon: IconName; label: string }> = {
  phone: { icon: 'smartphone', label: 'helpGuide.place.phone' },
  foldable: { icon: 'book-open', label: 'helpGuide.place.foldable' },
  'large-screen': { icon: 'tablet', label: 'helpGuide.place.largeScreen' },
  app: { icon: 'smartphone', label: 'helpGuide.place.app' },
  computer: { icon: 'monitor', label: 'helpGuide.place.computer' },
  mac: { icon: 'command', label: 'helpGuide.place.mac' },
}

const NEEDS: Record<HelpNeed, { icon: IconName; label: string }> = {
  premium: { icon: 'star', label: 'helpGuide.need.premium' },
  'premium-more': { icon: 'star', label: 'helpGuide.need.premiumMore' },
  account: { icon: 'user', label: 'helpGuide.need.account' },
}

const Tag = ({ icon, label }: { icon: IconName; label: string }) => (
  <Box className="flex-row items-center gap-[6px] rounded-full bg-light-primary px-[10px] py-[5px]">
    <FeatherIcon name={icon} size={13} color="link" />
    <Text className="text-[13px] text-link">{label}</Text>
  </Box>
)

const Step = ({ number, text }: { number: number; text: string }) => (
  <Box className="flex-row gap-[12px]">
    <Box className="w-[26px] h-[26px] rounded-full bg-light-primary items-center justify-center">
      <Text className="text-[13px] font-bold text-link">{number}</Text>
    </Box>
    <HelpText text={text} className="flex-1 text-[16px] leading-[23px] pt-[1px]" />
  </Box>
)

/** What a card teaches, step by step, with its tip and the page to open. */
const CardText = ({ card }: { card: HelpCard }) => {
  const { t } = useTranslation()
  const router = useRouter()
  const pushRoute = usePushRouteOnce()
  const path = helpCardPath(card.id)
  const tags = [...card.places.map(place => PLACES[place]), ...card.needs.map(need => NEEDS[need])]
  return (
    <Box className="px-[20px] gap-[18px]">
      {tags.length ? (
        <Box className="flex-row flex-wrap gap-[8px]">
          {tags.map(tag => (
            <Tag key={tag.label} icon={tag.icon} label={t(tag.label)} />
          ))}
        </Box>
      ) : null}
      <Card className="p-[16px] gap-[14px]">
        {card.steps.map((step, index) => (
          <Step key={index} number={index + 1} text={step} />
        ))}
      </Card>
      {card.tip ? (
        <Box className="flex-row gap-[12px] rounded-[16px] bg-light-secondary px-[16px] py-[14px]">
          <Box className="pt-[2px]">
            <FeatherIcon name="zap" size={18} color="default" />
          </Box>
          <HelpText text={card.tip} className="flex-1 text-[15px] leading-[21px]" />
        </Box>
      ) : null}
      {path ? (
        <Button
          onPress={() =>
            path === ASSISTANT_PATH ? openAssistant(router) : pushRoute({ pathname: path as never })
          }
        >
          {t('helpGuide.open')}
        </Button>
      ) : null}
    </Box>
  )
}

const CardHeading = ({ card }: { card: HelpCard }) => (
  <Box className="px-[20px] gap-[6px]">
    <Text accessibilityRole="header" className="text-[26px] leading-[32px] font-bold">
      {card.title}
    </Text>
    <Text className="text-[16px] leading-[23px] text-grey">{card.summary}</Text>
  </Box>
)

/** One card of the guide: a film, a drawn gesture or a picture, then the steps. */
const HelpCardScreen = () => {
  const { t } = useTranslation()
  const { id } = useLocalSearchParams<{ id?: string }>()
  const guide = useHelpGuide()
  const page = useWidePage()
  const found = findHelpCard(guide, id)
  const title = found ? found.family.title : t('helpGuide.title')
  const maxWidth = page.wide ? splitPageWidth(TEXT_WIDTH) : 640
  if (!guide || !found) {
    return (
      <HelpPage title={title} page={page} maxWidth={maxWidth}>
        {null}
      </HelpPage>
    )
  }

  const { card, next } = found
  const demos = HELP_CARD_DEMOS[card.id] ?? []
  const related = card.related.flatMap(other => findHelpCard(guide, other)?.card ?? [])
  // The gestures explain the card on their own: on a phone its picture then follows the steps.
  const pictureLast = demos.length > 0 && !page.wide

  const gestures = demos.length ? (
    <Box className="px-[20px] gap-[12px]">
      {demos.map(demo => (
        <Card key={demo} className="items-center py-[8px]">
          <GestureDemo id={demo} />
        </Card>
      ))}
    </Box>
  ) : null
  const picture = card.video ? (
    <Box className="px-[20px]">
      <HelpFilm card={card} language={guide.language} />
    </Box>
  ) : card.image ? (
    <Box className="px-[20px]">
      <HelpPicture card={card} language={guide.language} />
    </Box>
  ) : null
  const seeNext = (
    <Box className="gap-[2px]">
      {related.length ? (
        <ListSection title={t('helpGuide.related')} separatorInset={56}>
          {related.map(other => (
            <HelpCardRow key={other.id} card={other} icon />
          ))}
        </ListSection>
      ) : null}
      {next && !related.some(other => other.id === next.id) ? (
        <ListSection title={t('helpGuide.next')}>
          <HelpCardRow card={next} icon />
        </ListSection>
      ) : null}
    </Box>
  )

  return (
    <HelpPage title={title} page={page} maxWidth={maxWidth}>
      {page.wide ? (
        <SplitColumns
          key={card.id}
          height={page.height}
          startMaxWidth={TEXT_WIDTH}
          endWidth={SPLIT_SIDE_WIDTH}
          start={
            <Box className="gap-[22px]">
              <CardHeading card={card} />
              <CardText card={card} />
              {seeNext}
            </Box>
          }
          end={
            <Box className="gap-[16px]">
              {gestures}
              {picture}
            </Box>
          }
        />
      ) : (
        <Box key={card.id} className="gap-[22px]">
          <CardHeading card={card} />
          {gestures}
          {pictureLast ? null : picture}
          <CardText card={card} />
          {pictureLast ? picture : null}
          {seeNext}
        </Box>
      )}
    </HelpPage>
  )
}

export default HelpCardScreen
