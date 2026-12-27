// surface-allow: the children's stories are a painted world of their own, with its own radii and shadows (kidsTheme.ts)
import { useTranslation } from 'react-i18next'
import Box from '~common/ui/Box'
import { usePushRouteOnce } from '~navigation/usePushRouteOnce'
import type { KidsPerson } from '../kidsCatalog'
import { KIDS_PATH } from '../kidsConfig'
import { useKidsSheet } from '../KidsSheet'
import { KIDS } from '../kidsTheme'
import { BigButton, KidsText, Portrait } from '../KidsUi'
import { useKidsPerson } from '../useKidsCatalog'

/** Someone of the stories, told to a child, with a way to the app's own page about them. */
const PersonSheet = ({ person, wide }: { person: KidsPerson; wide: boolean }) => {
  const { t } = useTranslation()
  const { data } = useKidsPerson(person.slug)
  const sheet = useKidsSheet()
  const push = usePushRouteOnce()
  return (
    <Box
      className={`px-[22px] pt-[30px] ${wide ? 'flex-row gap-[22px] items-start' : 'items-center'}`}
    >
      <Portrait slug={person.slug} size={148} />
      <Box className={wide ? 'flex-1' : 'w-full'}>
        <KidsText
          accessibilityRole="header"
          face="heavy"
          size={32}
          className={wide ? 'pr-[60px]' : 'text-center mt-[14px]'}
        >
          {person.name}
        </KidsText>
        <KidsText color={KIDS.soft} className={wide ? '' : 'text-center'}>
          {person.subtitle}
        </KidsText>
        <Box className="gap-[10px] mt-[14px] mb-[18px]">
          {data?.text.map(paragraph => (
            <KidsText key={paragraph} size={17}>
              {paragraph}
            </KidsText>
          ))}
          {!!data?.fact && (
            <Box
              className="rounded-[18px] px-[16px] py-[12px]"
              style={{ backgroundColor: KIDS.cream }}
            >
              <KidsText size={17}>
                <KidsText face="title" size={17}>{`${t('kids.didYouKnow')} `}</KidsText>
                {data.fact}
              </KidsText>
            </Box>
          )}
        </Box>
        <Box className="gap-[10px]">
          <BigButton
            light
            label={t('kids.allTheirStories')}
            onPress={() => {
              sheet.close()
              push({ pathname: KIDS_PATH, params: { view: 'list', search: person.name } })
            }}
          />
          {!!person.entity && (
            <BigButton
              light
              label={t('kids.knowMore')}
              // The app's page opens over this sheet, which is still there once it closes.
              onPress={() =>
                push({ pathname: '/strong/entity', params: { entityKey: person.entity } })
              }
            />
          )}
        </Box>
      </Box>
    </Box>
  )
}

export default PersonSheet
