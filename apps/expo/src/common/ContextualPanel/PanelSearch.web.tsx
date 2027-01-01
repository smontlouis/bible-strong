import Box from '~common/ui/Box'
import { FeatherIcon } from '~common/ui/Icon'
import { TextInput } from '~common/ui/InterfaceTextInput'
import { useTranslation } from 'react-i18next'
import { useTheme } from '~themes/ThemeProvider'

export default function PanelSearch({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation()
  const theme = useTheme()
  return (
    <Box
      dataSet={{ focusGroup: 'true' }}
      className="self-stretch m-2 flex-row items-center gap-[8px] h-[36px] px-[10px] rounded-[8px] bg-opacity5"
    >
      <FeatherIcon name="search" size={15} color="grey" />
      <TextInput
        accessibilityLabel={t('Rechercher')}
        placeholder={t('Rechercher')}
        placeholderTextColor={theme.colors.grey}
        value={value}
        onChangeText={onChange}
        style={{ flex: 1, minWidth: 0, height: '100%', color: theme.colors.default, fontSize: 14 }}
      />
    </Box>
  )
}
