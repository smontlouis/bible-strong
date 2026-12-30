import { useAtomValue, useSetAtom, useStore } from 'jotai/react'
import type { PrimitiveAtom } from 'jotai/vanilla'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { colorWithOpacity } from '~themes/colorValues'
import Box from '~common/ui/Box'
import Text from '~common/ui/Text'
import TabIcon from '~features/app-switcher/utils/getIconByTabType'
import { MIN_TAB_COLUMN_ROOM } from '~state/tabTables'
import {
  activeTabTableAtom,
  cachedTabIdsAtom,
  readerWidthAtom,
  savedParallelVersionsAtom,
  tabsAtom,
  updateActiveGroupAtom,
  type TabItem,
} from '~state/tabs'
import { useTheme } from '~themes/ThemeProvider'
import { resolveUniverseColors } from '~themes/universeColors'
import {
  createArrangement,
  getArrangementColumns,
  getLastReadText,
  openArrangement,
  type Arrangement,
  type ArrangementPiece,
} from '../../arrangements'
import { useArrangements } from '../../useArrangements'

const GAP = 14
const MIN_WIDTH = 90
const MAX_WIDTH = 116
const HEIGHT = 68
const TILE_GAP = 3

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'

const PIECE_TYPES: Record<ArrangementPiece, TabItem['type']> = {
  bible: 'bible',
  otherBible: 'bible',
  original: 'strong',
  strong: 'strong',
  commentary: 'commentary',
  compare: 'compare',
  study: 'study',
}

/** One tile of the screen in small, in the colour of what opens there. */
function Tile({ piece, isLit }: { piece: ArrangementPiece; isLit: boolean }) {
  const { colors } = useTheme()
  const type = PIECE_TYPES[piece]
  const { foreground } = resolveUniverseColors(colors, type)
  return (
    <Box className="flex-1 overflow-hidden bg-surface" style={{ borderRadius: 7 }}>
      <Box
        className="flex-1 items-center justify-center"
        style={
          {
            borderRadius: 7,
            borderWidth: 1,
            borderColor: colorWithOpacity(foreground, isLit ? 0.5 : 0.22),
            backgroundColor: colorWithOpacity(foreground, isLit ? 0.2 : 0.1),
            transitionProperty: 'background-color, border-color',
            transitionDuration: '160ms',
          } as object
        }
      >
        {piece === 'original' ? (
          <Text className="text-[13px] leading-[16px] font-medium" style={{ color: foreground }}>
            אα
          </Text>
        ) : (
          <TabIcon type={type} size={15} />
        )}
      </Box>
    </Box>
  )
}

/** The screen in small: Tabs that open side by side, in the place of the new Tab. */
export default function ArrangementRow({ tabAtom }: { tabAtom: PrimitiveAtom<TabItem> }) {
  const { t } = useTranslation()
  const arrangements = useArrangements()
  const store = useStore()
  const newTab = useAtomValue(tabAtom)
  const updateGroup = useSetAtom(updateActiveGroupAtom)
  const [width, setWidth] = useState(0)
  const isStill = useReducedMotion()
  // Already beside others, the new Tab takes one place, not several.
  const isBeside = !!useAtomValue(activeTabTableAtom)
  const hasRoom = useAtomValue(readerWidthAtom) >= 2 * MIN_TAB_COLUMN_ROOM
  if (isBeside || !hasRoom) return null

  const open = (arrangement: Arrangement) => {
    const read = getLastReadText(store.get(tabsAtom), store.get(cachedTabIdsAtom))
    const columns = createArrangement(arrangement, read, store.get(savedParallelVersionsAtom))
    updateGroup(group => openArrangement(group, newTab.id, columns))
  }

  // In one row, or in two even ones
  const fitting = Math.floor((width + GAP) / (MIN_WIDTH + GAP))
  const perRow =
    fitting >= arrangements.length ? arrangements.length : Math.ceil(arrangements.length / 2)
  const itemWidth = Math.min(MAX_WIDTH, Math.floor((width - GAP * (perRow - 1)) / perRow))

  return (
    <Box
      className="flex-row flex-wrap justify-center"
      style={{ columnGap: GAP, rowGap: 22, marginBottom: 46, minHeight: HEIGHT + 28 }}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
    >
      {width > 0 &&
        arrangements.map(arrangement => (
          <Pressable
            key={arrangement}
            testID={`new-tab-arrangement-${arrangement}`}
            accessibilityRole="button"
            accessibilityLabel={t(`tabs.${arrangement}`)}
            onPress={() => open(arrangement)}
            style={{ width: itemWidth }}
          >
            {({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => (
              <>
                <Box
                  className="flex-row"
                  style={
                    {
                      height: HEIGHT,
                      gap: TILE_GAP,
                      transform: isStill
                        ? undefined
                        : [
                            { translateY: hovered && !pressed ? -3 : 0 },
                            { scale: pressed ? 0.97 : 1 },
                          ],
                      transitionProperty: 'transform',
                      transitionDuration: '160ms',
                      transitionTimingFunction: EASE_OUT,
                    } as object
                  }
                >
                  {getArrangementColumns(arrangement).map(({ w, pieces }, column) => (
                    <Box key={column} style={{ flex: w, gap: TILE_GAP }}>
                      {pieces.map(piece => (
                        <Tile key={piece} piece={piece} isLit={!!hovered} />
                      ))}
                    </Box>
                  ))}
                </Box>
                <Text className="text-center text-[13px] leading-[17px] font-medium mt-[10px]">
                  {t(`tabs.${arrangement}`)}
                </Text>
              </>
            )}
          </Pressable>
        ))}
    </Box>
  )
}
