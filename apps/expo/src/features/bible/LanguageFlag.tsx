import { SvgXml } from 'react-native-svg'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import { LANGUAGE_FLAG_SVGS } from './languageFlagSvgs'

/** A language as a round flag; a language without one shows its code in a grey round. */
const LanguageFlag = ({ language, size }: { language: string; size: number }) => {
  const xml = LANGUAGE_FLAG_SVGS[language]
  if (xml) return <SvgXml xml={xml} width={size} height={size} />

  return (
    <Box
      className="overflow-hidden border-continuous items-center justify-center rounded-full bg-opacity5"
      style={{ width: size, height: size }}
    >
      <Text className="font-bold text-grey" style={{ fontSize: size * 0.36 }}>
        {language.slice(0, 2).toUpperCase()}
      </Text>
    </Box>
  )
}

export default LanguageFlag
