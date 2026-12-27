import Box from '~common/ui/Box'
import Text from '~common/ui/Text'

import {
  BibleMapFrame,
  type BibleMapGridProps,
  BibleMapTargets,
  BookAbbreviation,
  fillOf,
  numberColorOf,
  OpenBookAction,
  OpenBookHeader,
  radiusOf,
  RING,
  RING_GAP,
} from './BibleMapParts'
import { MarkShapes } from './MarkShapes'

/**
 * Ma Bible's grid on the Web, where Skia is not loaded: the same layout as the phone's picture,
 * drawn as views, a button per book with its squares inside, and per chapter of the opened book.
 */
const BibleMapGrid = ({
  layout,
  titles,
  books,
  chapterLabel,
  colors,
  onToggle,
  onOpenChapter,
  bookAction,
}: BibleMapGridProps) => (
  <BibleMapFrame layout={layout} titles={titles}>
    {layout.rules.map(rule => (
      <Box
        key={rule.y}
        className="bg-separator"
        style={{
          position: 'absolute',
          left: rule.x,
          top: rule.y,
          width: rule.width,
          height: rule.height,
        }}
      />
    ))}
    <BibleMapTargets
      layout={layout}
      books={books}
      chapterLabel={chapterLabel}
      onToggle={onToggle}
      onOpenChapter={onOpenChapter}
      renderLine={line => {
        const text = books[line.book.id]
        if (!text) return null
        if (line.open) return <OpenBookHeader text={text} />
        return (
          <>
            <BookAbbreviation text={text} colors={colors} cell={layout.cell} />
            <MarkShapes
              width={line.hit.width}
              height={line.hit.height}
              marks={line.squares.map(square => ({
                x: square.x - line.hit.x,
                y: square.y - line.hit.y,
                width: square.size,
                height: square.size,
                radius: radiusOf(square.size),
                color: fillOf(colors, square),
              }))}
            />
          </>
        )
      }}
      renderTile={tile => (
        <Box
          className="items-center justify-center"
          style={{
            width: tile.width,
            height: tile.height,
            borderRadius: radiusOf(tile.width),
            backgroundColor: fillOf(colors, tile),
            borderWidth: tile.ringed ? RING : 0,
            borderColor: colors.read,
            // surface-allow: a line drawn inside the tile, not a shadow.
            ...(tile.ringed &&
              tile.read && { boxShadow: `inset 0 0 0 ${RING_GAP}px ${colors.reverse}` }),
          }}
        >
          <Text
            className="text-[11px] font-semibold"
            style={{
              color: numberColorOf(colors, tile),
              fontVariant: ['tabular-nums'],
            }}
          >
            {tile.chapter}
          </Text>
        </Box>
      )}
    />
    <OpenBookAction layout={layout} action={bookAction} />
  </BibleMapFrame>
)

export default BibleMapGrid
