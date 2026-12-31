import { Image } from 'expo-image'
import { useTranslation } from 'react-i18next'
import XIcon from '~common/XIcon'
import { FeatherIcon } from '~common/ui/Icon'
import { ICON_TILE_SIZE } from '~common/ui/IconTile'
import ListSection, { ListRow } from '~common/ui/ListSection'
import { FACEBOOK_URL, X_URL } from '~helpers/socialLinks'
import { useStoreReviewing } from '~helpers/storeReviewing'
import useLanguage from '~helpers/useLanguage'

/**
 * « Aller plus loin »: Audibible, donation, X, Facebook, the guide and FAQ, one line each, grouped in
 * one card at every width.
 */
const HomeGoFurther = () => {
  const { t } = useTranslation()
  const lang = useLanguage()
  const storeIsReviewing = useStoreReviewing()

  const rows = [
    <ListRow
      key="audibible"
      href="https://click.audibible.app/5nmN/stephane30"
      label={t('audibible.try')}
      accessibilityLabel={t('audibible.try')}
      accessibilityHint={t('audibible.description')}
      icon={
        <Image
          source={require('~assets/images/audibible-icon.png')}
          accessible={false}
          style={{ width: ICON_TILE_SIZE, height: ICON_TILE_SIZE }}
        />
      }
    />,
    ...(storeIsReviewing
      ? []
      : [
          <ListRow
            key="donation"
            href={`https://bible-strong.app/${lang === 'fr' ? 'fr/' : ''}give`}
            label={t('donation.title')}
            accessibilityLabel={t('donation.title')}
            accessibilityHint={t('donation.description')}
            icon={<FeatherIcon name="heart" size={18} color="color2" />}
            iconTint="color2"
          />,
        ]),
    <ListRow
      key="follow-x"
      href={X_URL}
      label={t('social.followOnX')}
      icon={<XIcon size={16} color="grey" />}
    />,
    <ListRow
      key="follow-facebook"
      href={FACEBOOK_URL}
      label={t('social.followOnFacebook')}
      icon={<FeatherIcon name="facebook" size={18} color="grey" />}
    />,
    <ListRow
      key="guide"
      route="Guide"
      label={t('helpGuide.title')}
      accessibilityHint={t('helpGuide.entry')}
      icon={<FeatherIcon name="compass" size={18} color="primary" />}
      iconTint="primary"
    />,
    <ListRow
      key="faq"
      route="FAQ"
      label={t('FAQ')}
      icon={<FeatherIcon name="help-circle" size={18} color="grey" />}
    />,
  ]

  return <ListSection className="mb-[32px]">{rows}</ListSection>
}

export default HomeGoFurther
