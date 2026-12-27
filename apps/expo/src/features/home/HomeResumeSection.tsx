import { useTranslation } from 'react-i18next'
import Link from '~common/Link'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import HistoryHomeSection, { useHomeHistory } from '~features/history/HistoryHomeSection'
import HomeSectionTitle from './HomeSectionTitle'
import { useHomeLayout } from './homeLayout'

/** « Tout voir », the History link. */
const SeeAllHistory = () => {
  const { t } = useTranslation()
  return (
    <Link
      route="History"
      accessibilityLabel={`${t('history.seeAll')} · ${t('history.title')}`}
      className="py-[12px]"
    >
      <Text className="text-link text-[13px] font-bold">{t('history.seeAll')}</Text>
    </Link>
  )
}

/** « Reprendre »: the latest History entries. Nothing while the history is empty. */
const HomeResumeSection = () => {
  const { t } = useTranslation()
  // A mouse cannot swipe the row of a phone, so a wider column lays the entries two by two.
  const { wide } = useHomeLayout()
  if (!useHomeHistory().length) return null

  return (
    <>
      <HomeSectionTitle title={t('home.resume')} action={<SeeAllHistory />} />
      {wide ? (
        <Box className="px-[20px]">
          <HistoryHomeSection headerless columns={2} />
        </Box>
      ) : (
        <HistoryHomeSection headerless />
      )}
    </>
  )
}

export default HomeResumeSection
