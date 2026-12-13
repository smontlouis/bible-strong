import Box from '~common/ui/Box'
import Text from '~common/ui/Text'

import {
  BibleMapFrame,
  type BibleMapGridProps,
  BibleMapTargets,
  BookAbbreviation,
  CELL_RADIUS,
  OpenBookHeader,
  TILE_RADIUS,
} from './BibleMapParts'
import { CELL } from './bibleMapLayout'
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
            <BookAbbreviation text={text} colors={colors} />
            <MarkShapes
              width={line.hit.width}
              height={line.hit.height}
              marks={line.squares.map(square => ({
                x: square.x - line.hit.x,
                y: square.y - line.hit.y,
                width: CELL,
                height: CELL,
                radius: CELL_RADIUS,
                color: square.read ? colors.read : colors.unread,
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
            borderRadius: TILE_RADIUS,
            backgroundColor: tile.read ? colors.read : colors.unread,
          }}
        >
          <Text
            className="text-[11px] font-semibold"
            style={{
              color: tile.read ? colors.reverse : colors.unreadNumber,
              fontVariant: ['tabular-nums'],
            }}
          >
            {tile.chapter}
          </Text>
        </Box>
      )}
    />
  </BibleMapFrame>
)

export default BibleMapGrid
