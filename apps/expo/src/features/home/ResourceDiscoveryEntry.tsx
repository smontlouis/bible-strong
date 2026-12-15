import { createContext, useContext, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Link, { type LinkProps } from '~common/Link'
import { FeatherIcon } from '~common/ui/Icon'
import Text from '~common/ui/Text'
import Box from '~common/ui/Box'
import type { MainStackProps } from '~navigation/type'

/** Height of an entry's picture in a tall card's header row, the height of its shuffle button. */
const MEDIA_HEIGHT = 36
/** Height of an entry's picture in a compact card: the whole height of its content. */
const COMPACT_MEDIA_HEIGHT = 52

/** Set by the home around each card: the resource icon shown before the category. */
export const DiscoveryCardContext = createContext<{ icon: ReactNode; compact?: boolean } | null>(
  null
)

/**
 * Fixed card: a header row with the resource icon, the category and the shuffle button, above
 * the word on one line and its gloss. Shuffle is a sibling of the entry link, so it never opens
 * the reader; only the entry remounts when the word changes, which fades it in on Web.
 * A compact card (the wider home) sets it all on one row: the icon, the word above its category
 * and gloss, then the shuffle button.
 * An entry with a picture (a character, a place, an event, a video) shows it in place of the
 * icon, its title in the lettering of the words and a line under it (`subtitle`).
 */
export default function ResourceDiscoveryEntry({
  title,
  category,
  original,
  subtitle,
  renderMedia,
  detail,
  onShuffle,
  isRefreshing,
}: {
  title: string
  category: string
  original?: string
  /** A line under the title of an entry with a picture: who, where or when. */
  subtitle?: string
  /** The entry's picture at the given height, in place of the resource icon. */
  renderMedia?: (height: number) => ReactNode
  detail: LinkProps<keyof MainStackProps>
  onShuffle: () => void
  isRefreshing?: boolean
}) {
  const { t } = useTranslation()
  const card = useContext(DiscoveryCardContext)

  const shuffle = (
    <Link
      onPress={onShuffle}
      disabled={isRefreshing}
      accessibilityState={{ busy: isRefreshing, disabled: isRefreshing }}
      accessibilityLabel={t('home.discovery.shuffle')}
      className="items-center justify-center shrink-0 h-[36px] w-[36px] rounded-full bg-canvas"
    >
      <FeatherIcon name="shuffle" size={17} color="grey" />
    </Link>
  )

  if (card?.compact)
    return (
      <Box className="flex-1 min-w-0 flex-row items-center gap-[12px]">
        {renderMedia ? (
          <Box key={title} className="bs-home-discovery-fade">
            {renderMedia(COMPACT_MEDIA_HEIGHT)}
          </Box>
        ) : (
          card.icon
        )}
        <Link
          {...detail}
          className="flex-1 min-w-0"
          accessibilityLabel={t('home.discovery.readEntry', { word: title })}
        >
          {/* items-start: a Hebrew word stays on the left like the others. */}
          <Box
            key={JSON.stringify([original, title])}
            className="bs-home-discovery-fade min-w-0 items-start"
          >
            {/* A title beside a picture (an event, a video) may run long: it wraps once. */}
            <Text
              className={renderMedia ? 'text-[17px] leading-[22px]' : 'text-[20px] leading-[26px]'}
              style={{ fontFamily: 'Literata Book' }}
              numberOfLines={renderMedia ? 2 : 1}
            >
              {original ?? title}
            </Text>
            <Text className="text-[13px] leading-[18px] text-tertiary" numberOfLines={1}>
              {category}
              {original ? (
                <>
                  {' · '}
                  <Text className="text-[13px] leading-[18px] font-bold">{title}</Text>
                </>
              ) : subtitle ? (
                ` · ${subtitle}`
              ) : null}
            </Text>
          </Box>
        </Link>
        {shuffle}
      </Box>
    )

  return (
    <Box className="flex-1 min-w-0 gap-[10px]">
      <Box className="flex-row items-center justify-between gap-[8px]">
        <Box className="flex-1 min-w-0 flex-row items-center gap-[8px]">
          {renderMedia ? (
            <Box key={title} className="bs-home-discovery-fade">
              {renderMedia(MEDIA_HEIGHT)}
            </Box>
          ) : (
            card?.icon
          )}
          <Text className="shrink text-[13px] text-tertiary" numberOfLines={1}>
            {category}
          </Text>
        </Box>
        {shuffle}
      </Box>
      <Link
        {...detail}
        className="min-w-0"
        accessibilityLabel={t('home.discovery.readEntry', { word: title })}
      >
        <Box
          key={JSON.stringify([original, title])}
          className="bs-home-discovery-fade min-w-0 items-start gap-[2px]"
        >
          {original ? (
            <Text
              className="text-[24px] leading-[30px]"
              style={{ fontFamily: 'Literata Book' }}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {original}
            </Text>
          ) : null}
          {renderMedia ? (
            <>
              <Text
                className="text-[19px] leading-[24px]"
                style={{ fontFamily: 'Literata Book' }}
                numberOfLines={subtitle ? 2 : 3}
              >
                {title}
              </Text>
              {subtitle ? (
                <Text className="text-[13px] leading-[18px] text-tertiary" numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </>
          ) : (
            <Text className="text-[15px] leading-[20px] font-bold" numberOfLines={1}>
              {title}
            </Text>
          )}
        </Box>
      </Link>
    </Box>
  )
}
