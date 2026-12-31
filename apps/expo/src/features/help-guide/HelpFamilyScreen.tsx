import { useLocalSearchParams } from 'expo-router'
import { useTranslation } from 'react-i18next'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import IconTile from '~common/ui/IconTile'
import ListSection from '~common/ui/ListSection'
import Text from '~common/ui/Text'
import { useWidePage } from '~common/ui/useWidePage'
import HelpCardRow from './HelpCardRow'
import HelpPage from './HelpPage'
import { HELP_FAMILY_STYLE } from './helpGuideApp'
import { useHelpGuide } from './useHelpGuide'

/** The cards of one family. */
const HelpFamilyScreen = () => {
  const { t } = useTranslation()
  const { id } = useLocalSearchParams<{ id?: string }>()
  const guide = useHelpGuide()
  const page = useWidePage()
  const family = guide?.families.find(item => item.id === id)

  return (
    <HelpPage title={t('helpGuide.title')} page={page} maxWidth={640}>
      {family ? (
        <>
          <Box className="px-[20px] pb-[18px] gap-[10px]">
            <IconTile tint={HELP_FAMILY_STYLE[family.id].tint} size={44} className="rounded-[12px]">
              <FeatherIcon
                name={HELP_FAMILY_STYLE[family.id].icon}
                size={22}
                color={HELP_FAMILY_STYLE[family.id].tint}
              />
            </IconTile>
            <Box className="gap-[4px]">
              <Text accessibilityRole="header" className="text-[24px] leading-[30px] font-bold">
                {family.title}
              </Text>
              <Text className="text-[15px] leading-[21px] text-grey">{family.summary}</Text>
            </Box>
          </Box>
          <ListSection>
            {family.cards.map(card => (
              <HelpCardRow key={card.id} card={card} />
            ))}
          </ListSection>
        </>
      ) : null}
    </HelpPage>
  )
}

export default HelpFamilyScreen
