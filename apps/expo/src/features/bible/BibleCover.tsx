import { useTranslation } from 'react-i18next'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import { versions } from '~helpers/bibleVersions'

/** Who made the translation, for the versions readers know by that name. */
const TRANSLATORS: Record<string, string> = {
  LSG: 'Louis Segond',
  DBY: 'John Nelson Darby',
  DARBY: 'John Nelson Darby',
  OST: 'Jean-Frédéric Ostervald',
  FMAR: 'David Martin',
}

const STYLE_KEYS = {
  'word-for-word': 'versionCatalog.style.wordForWord',
  balanced: 'versionCatalog.style.balanced',
  'thought-for-thought': 'versionCatalog.style.thoughtForThought',
  paraphrase: 'versionCatalog.style.paraphrase',
} as const

/** The year in the version's name or copyright line, such as 1910 for the Segond. */
const versionYear = (version: string) => {
  const known = versions[version]
  const found = `${known?.name ?? ''} ${known?.c ?? ''}`.match(/\b(1[4-9]\d\d|20\d\d)\b/)
  return found?.[1]
}

// The cover stays the same blue in both themes: it is a book, not a surface of the app.
const COVER = '#2c4a9e'

/**
 * A Bible seen from the front: its spine on the left, the version's code on the cover. Large, it
 * also names the translator or the style, the language and the year; small, beside a title that
 * already says them, it keeps the code alone.
 */
export const BibleCover = ({ version, size }: { version: string; size: 'large' | 'small' }) => {
  const { t } = useTranslation()
  if (size === 'small')
    return (
      <Box
        className="w-[72px] h-[96px] rounded-l-[3px] rounded-r-[8px] border-continuous overflow-hidden justify-between pt-[12px] pb-[12px] pl-[16px] pr-[8px]"
        style={{
          backgroundColor: COVER,
          boxShadow: '0px 10px 18px -10px rgba(16, 27, 53, 0.55)',
        }}
      >
        <Box className="absolute left-0 top-0 bottom-0 w-[7px] bg-black/20" />
        <Box className="h-px bg-white/45" />
        <Text
          className="text-white font-bold text-[22px] leading-[26px]"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
        >
          {version}
        </Text>
      </Box>
    )
  const known = versions[version]
  const language = known?.language
  const subtitle =
    TRANSLATORS[version] ??
    (known?.readingProfile ? t(STYLE_KEYS[known.readingProfile]) : undefined)
  const year = versionYear(version)
  return (
    <Box
      className="w-[196px] h-[262px] rounded-l-[6px] rounded-r-[16px] border-continuous overflow-hidden justify-between pt-[24px] pb-[20px] pl-[34px] pr-[20px]"
      style={{
        backgroundColor: COVER,
        boxShadow: '0px 18px 30px -18px rgba(16, 27, 53, 0.55)',
      }}
    >
      <Box className="absolute left-0 top-0 bottom-0 w-[14px] bg-black/20" />
      <Box className="h-px bg-white/45" />
      <Box className="gap-[8px]">
        <Text
          className="text-white font-bold text-[48px] leading-[52px]"
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {version}
        </Text>
        {!!subtitle && (
          <Text className="text-white/85 text-[14px] leading-[19px]" numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </Box>
      <Box className="flex-row justify-between">
        <Text className="text-white/80 text-[12px]">
          {language
            ? t(`versionCatalog.language.${language === 'he-grc' ? 'heGrc' : language}`)
            : ''}
        </Text>
        {!!year && <Text className="text-white/80 text-[12px]">{year}</Text>}
      </Box>
    </Box>
  )
}
