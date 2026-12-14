import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { HStack, TouchableBox } from '~common/ui/Box'
import Text from '~common/ui/Text'
import type { Tradition } from '../types'

/** The traditions that hold a position, each leading to its page. */
const TraditionTags = ({
  ids,
  traditions,
  highlighted,
}: {
  ids: string[]
  traditions: Tradition[]
  highlighted?: string | null
}) => {
  const { t } = useTranslation()
  const router = useRouter()
  if (!ids.length)
    return <Text className="text-[13px] text-grey">{t('confessions.schoolOfThought')}</Text>
  return (
    <HStack className="flex-wrap gap-[6px]">
      {ids.map(id => {
        const tradition = traditions.find(item => item.id === id)
        if (!tradition) return null
        const on = id === highlighted
        return (
          <TouchableBox
            key={id}
            onPress={() => router.push({ pathname: '/confessions-tradition', params: { id } })}
            accessibilityLabel={tradition.name}
            className={
              on
                ? 'rounded-full px-[10px] py-[4px] bg-light-primary'
                : 'rounded-full px-[10px] py-[4px] bg-opacity5'
            }
          >
            <Text className={on ? 'text-[13px] text-link font-semibold' : 'text-[13px]'}>
              {tradition.name}
            </Text>
          </TouchableBox>
        )
      })}
    </HStack>
  )
}

export default TraditionTags
