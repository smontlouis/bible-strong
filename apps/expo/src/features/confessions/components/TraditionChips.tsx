import { ScrollView } from 'react-native'
import { HStack, TouchableBox } from '~common/ui/Box'
import { twMerge } from '~common/ui/classNames'
import Text from '~common/ui/Text'

type Option = { id: string | null; label: string }

/** A pill per option, in one line that scrolls; the chosen one is tinted and its label in `link`. */
const TraditionChips = ({
  options,
  value,
  onChange,
  wrap = false,
}: {
  options: Option[]
  value: string | null
  onChange: (id: string | null) => void
  /** Lay the pills on several lines rather than one line that scrolls. */
  wrap?: boolean
}) => {
  const pills = options.map(option => {
    const selected = option.id === value
    return (
      <TouchableBox
        key={option.id ?? 'none'}
        onPress={() => onChange(option.id)}
        accessibilityLabel={option.label}
        accessibilityState={{ selected }}
        className={twMerge(
          'rounded-full px-[12px] py-[6px]',
          selected ? 'bg-light-primary' : 'bg-opacity5'
        )}
      >
        <Text className={twMerge('text-[13px]', selected && 'text-link font-semibold')}>
          {option.label}
        </Text>
      </TouchableBox>
    )
  })
  if (wrap) return <HStack className="flex-wrap gap-[6px]">{pills}</HStack>
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}
      style={{ marginHorizontal: -16 }}
    >
      {pills}
    </ScrollView>
  )
}

export default TraditionChips
