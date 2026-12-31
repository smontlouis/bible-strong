import type { HelpCard } from '@bible-strong/help-guide'
import { useTranslation } from 'react-i18next'
import { FeatherIcon } from '~common/ui/Icon'
import { ListRow } from '~common/ui/ListSection'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import { HELP_FAMILY_STYLE } from './helpGuideApp'

/** One card in a list: what it teaches, and a film's mark when it has one. */
const HelpCardRow = ({ card, icon = false }: { card: HelpCard; icon?: boolean }) => {
  const { t } = useTranslation()
  const pushRoute = usePushRouteOnce()
  const { icon: name, tint } = HELP_FAMILY_STYLE[card.family]
  return (
    <ListRow
      label={card.title}
      description={card.summary}
      accessibilityLabel={card.video ? `${card.title}, ${t('helpGuide.film')}` : card.title}
      accessibilityHint={card.summary}
      icon={icon ? <FeatherIcon name={name} size={16} color={tint} /> : undefined}
      iconTint={tint}
      trailing={
        <FeatherIcon
          name={card.video ? 'play-circle' : 'chevron-right'}
          size={18}
          color={card.video ? 'primary' : 'grey'}
        />
      }
      onPress={() => pushRoute({ pathname: '/guide-card', params: { id: card.id } })}
    />
  )
}

export default HelpCardRow
