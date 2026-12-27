import { useTranslation } from 'react-i18next'
import Link, { type LinkProps } from '~common/Link'
import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'

/** The tile that ends a row of the home that scrolls: the way to the rest, as tall as the row. */
const HomeSeeAllTile = ({
  hint,
  width,
  ...way
}: {
  /** What « Tout voir » leads to. */
  hint: string
  width: number
} & Pick<LinkProps<'Plans'>, 'route' | 'onPress'>) => {
  const { t } = useTranslation()
  return (
    <Link
      {...way}
      accessibilityRole="button"
      accessibilityLabel={t('history.seeAll')}
      accessibilityHint={hint}
      className="rounded-[16px] bg-surface items-center justify-center gap-[10px]"
      style={{ width }}
    >
      <Box className="w-[44px] h-[44px] rounded-full bg-light-grey items-center justify-center">
        <FeatherIcon name="chevron-right" size={22} color="primary" />
      </Box>
      <Text className="text-link text-[15px] font-bold">{t('history.seeAll')}</Text>
    </Link>
  )
}

export default HomeSeeAllTile
